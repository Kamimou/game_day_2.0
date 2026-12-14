<?php

namespace App\Controller;

use App\Database;
use App\ArcadeReplay;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

final class ArcadeController extends AbstractController
{
    public function __construct(private Database $database, private ArcadeReplay $replay)
    {
    }

    private function output(array $data, int $status = 200): JsonResponse
    {
        $response = new JsonResponse($data, $status);
        $response->headers->set('Cache-Control', 'no-store');
        return $response;
    }

    private function payload(Request $request): array
    {
        if (!str_starts_with($request->headers->get('Content-Type', ''), 'application/json') || strlen($request->getContent()) > 300000) {
            throw new \InvalidArgumentException();
        }
        $origin = $request->headers->get('Origin');
        if ($origin && $origin !== $request->getSchemeAndHttpHost()) {
            throw new \InvalidArgumentException();
        }
        $body = json_decode($request->getContent(), true, 32, JSON_THROW_ON_ERROR);
        if (!is_array($body)) {
            throw new \InvalidArgumentException();
        }
        return $body;
    }

    #[Route('/api/arcade/leader', methods: ['GET'])]
    public function leader(): JsonResponse
    {
        $row = $this->database->get()->query('SELECT score FROM arcade_scores ORDER BY score DESC, id ASC LIMIT 1')->fetch();
        return $this->output(['score' => $row ? (int) $row['score'] : null]);
    }

    #[Route('/api/arcade/start', methods: ['POST'])]
    public function start(Request $request): JsonResponse
    {
        try {
            $body = $this->payload($request);
        } catch (\Throwable) {
            return $this->output(['error' => 'Demande invalide.'], 400);
        }
        if (($body['rulesVersion'] ?? null) !== 7) {
            return $this->output(['error' => 'Le jeu a été mis à jour. Actualise la page avant de rejouer.'], 409);
        }
        foreach (['firstName', 'lastName'] as $name) {
            if (!isset($body[$name]) || !is_string($body[$name]) || !trim($body[$name]) || mb_strlen($body[$name]) > 80) {
                return $this->output(['error' => 'Indique ton nom et ton prénom (80 caractères maximum).'], 422);
            }
        }

        $id = bin2hex(random_bytes(24));
        $seed = random_int(0, 4294967295);
        $this->database->get()->prepare(
            'INSERT INTO arcade_runs (id, firstName, lastName, seed, startedAt, finished, rulesVersion) VALUES (?, ?, ?, ?, ?, 0, 7)'
        )->execute([$id, trim($body['firstName']), trim($body['lastName']), $seed, (int) floor(microtime(true) * 1000)]);
        return $this->output(['runId' => $id, 'seed' => $seed, 'rulesVersion' => 7], 201);
    }

    #[Route('/api/arcade/finish', methods: ['POST'])]
    public function finish(Request $request): JsonResponse
    {
        try {
            $body = $this->payload($request);
        } catch (\Throwable) {
            return $this->output(['error' => 'Demande invalide.'], 400);
        }

        $pdo = $this->database->get();
        $q = $pdo->prepare('SELECT * FROM arcade_runs WHERE id = ?');
        $q->execute([is_string($body['runId'] ?? null) ? $body['runId'] : '']);
        $run = $q->fetch();
        if (!$run || $run['finished']) {
            return $this->output(['error' => 'Cette partie est introuvable ou déjà enregistrée.'], 409);
        }

        $elapsed = microtime(true) * 1000 - (int) $run['startedAt'];
        if ($elapsed > 7200000 || !is_int($body['ticks'] ?? null) || $body['ticks'] / 60 > $elapsed / 1000 + 2) {
            return $this->output(['error' => 'La durée de cette partie est invalide.'], 422);
        }

        try {
            try {
                $score = $this->replay->score((int) $run['seed'], $body['inputs'] ?? null, $body['ticks'], (int) ($run['rulesVersion'] ?? 1));
            } catch (\InvalidArgumentException $error) {
                // Runs started just before a rules update were promised version 2's
                // ruleset; fall back to it once if the recorded version disagrees.
                if ((int) ($run['rulesVersion'] ?? 1) !== 2) {
                    throw $error;
                }
                $score = $this->replay->score((int) $run['seed'], $body['inputs'] ?? null, $body['ticks'], 1);
            }
        } catch (\Throwable) {
            return $this->output(['error' => 'Impossible de vérifier cette partie. Relance le jeu et réessaie.'], 422);
        }

        $key = hash('sha256', mb_strtolower($run['firstName']) . "\n" . mb_strtolower($run['lastName']));
        $pdo->beginTransaction();
        try {
            $q = $pdo->prepare('UPDATE arcade_runs SET finished = 1 WHERE id = ? AND finished = 0');
            $q->execute([$run['id']]);
            if ($q->rowCount() !== 1) {
                $pdo->rollBack();
                return $this->output(['error' => 'Cette partie est déjà enregistrée.'], 409);
            }
            $pdo->prepare('INSERT INTO arcade_scores (firstName, lastName, playerKey, score, createdAt) VALUES (?, ?, ?, ?, ?)')
                ->execute([$run['firstName'], $run['lastName'], $key, $score, gmdate('c')]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
        return $this->output(['score' => $score], 201);
    }

    #[Route('/api/admin/arcade-scores', methods: ['GET'])]
    public function ranking(Request $request): JsonResponse
    {
        $session = $request->getSession();
        if (!$session->get('admin_email') || $session->get('admin_expires', 0) < time()) {
            return $this->output(['error' => 'Connecte-toi à l’espace organisateur.'], 401);
        }

        $rows = $this->database->get()->query(
            'SELECT s.* FROM arcade_scores s
             WHERE NOT EXISTS (
                 SELECT 1 FROM arcade_scores other
                 WHERE other.playerKey = s.playerKey
                 AND (other.score > s.score OR (other.score = s.score AND other.id < s.id))
             )
             ORDER BY s.score DESC, s.id ASC'
        )->fetchAll();

        foreach ($rows as &$row) {
            $row['id'] = (int) $row['id'];
            $row['score'] = (int) $row['score'];
            unset($row['playerKey']);
        }
        return $this->output(['scores' => $rows]);
    }
}
