<?php

namespace App\Controller;

use App\Database;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\PasswordHasher\Hasher\NativePasswordHasher;

#[Route('/api')]
final class ApiController extends AbstractController
{
    public function __construct(private Database $database)
    {
    }

    private function output(array $data, int $status = 200): JsonResponse
    {
        $response = new JsonResponse($data, $status);
        $response->headers->set('Cache-Control', 'no-store');
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        return $response;
    }

    private function payload(Request $request): array
    {
        if (!str_starts_with($request->headers->get('Content-Type', ''), 'application/json')) {
            throw new \InvalidArgumentException('Format JSON requis.');
        }
        $origin = $request->headers->get('Origin');
        if ($origin && $origin !== $request->getSchemeAndHttpHost()) {
            throw new \InvalidArgumentException('Origine refusée.');
        }
        if (strlen($request->getContent()) > 12000) {
            throw new \InvalidArgumentException('Demande trop volumineuse.');
        }
        $data = json_decode($request->getContent() ?: '{}', true, 32, JSON_THROW_ON_ERROR);
        if (!is_array($data)) {
            throw new \InvalidArgumentException('Demande invalide.');
        }
        return $data;
    }

    private function user(Request $request): ?array
    {
        $session = $request->getSession();
        if ($session->get('admin_expires', 0) < time()) {
            $session->remove('admin_email');
            return null;
        }
        $email = $session->get('admin_email');
        return $email ? ['email' => $email] : null;
    }

    #[Route('/availability', methods: ['GET'])]
    public function availability(): JsonResponse
    {
        $rows = $this->database->get()->query(
            'SELECT q.category, q.capacity, COUNT(r.id) AS accepted
             FROM quotas q
             LEFT JOIN registrations r ON r.category = q.category AND r.status = \'accepted\'
             GROUP BY q.category, q.capacity'
        )->fetchAll();

        $data = [];
        foreach ($rows as $row) {
            $data[$row['category']] = [
                'capacity' => (int) $row['capacity'],
                'accepted' => (int) $row['accepted'],
                'remaining' => (int) $row['capacity'] - (int) $row['accepted'],
            ];
        }
        return $this->output($data);
    }

    #[Route('/tournament', methods: ['GET'])]
    public function tournament(): JsonResponse
    {
        return $this->output([
            'name' => 'Game Day',
            'date' => null,
            'location' => 'IUT · salle à confirmer',
            'capacities' => ['mario-kart' => 8, 'smash' => 8, 'fifa' => 8, 'chill' => 20],
        ]);
    }

    #[Route('/registrations', methods: ['POST'])]
    public function register(Request $request): JsonResponse
    {
        try {
            $data = $this->payload($request);
        } catch (\Throwable) {
            return $this->output(['error' => 'Demande JSON invalide ou origine refusée.'], 400);
        }

        foreach (['firstName' => 80, 'lastName' => 80, 'nickname' => 40, 'email' => 180] as $field => $max) {
            if (!isset($data[$field]) || !is_string($data[$field]) || !trim($data[$field]) || strlen($data[$field]) > $max) {
                return $this->output(['error' => 'Merci de compléter correctement tous les champs.'], 422);
            }
            $data[$field] = trim($data[$field]);
        }
        $data['email'] = strtolower($data['email']);

        $validCategory = in_array($data['category'] ?? null, ['mario-kart', 'smash', 'fifa', 'chill'], true);
        if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL) || !$validCategory || ($data['rules'] ?? false) !== true || !is_bool($data['imageConsent'] ?? null)) {
            return $this->output(['error' => 'Vérifie ton email, ta session et l’acceptation du règlement.'], 422);
        }

        $reference = 'GD-' . strtoupper(bin2hex(random_bytes(4)));
        $id = bin2hex(random_bytes(16));
        try {
            $this->database->get()->prepare(
                'INSERT INTO registrations (id, reference, firstName, lastName, nickname, email, category, status, imageConsent, createdAt)
                 VALUES (?, ?, ?, ?, ?, ?, ?, \'pending\', ?, ?)'
            )->execute([
                $id, $reference, $data['firstName'], $data['lastName'], $data['nickname'],
                $data['email'], $data['category'], $data['imageConsent'] ? 1 : 0, gmdate('c'),
            ]);
        } catch (\PDOException $e) {
            if ($e->getCode() === '23000') {
                return $this->output(['error' => 'Une demande existe déjà pour cet email et cette session.'], 409);
            }
            throw $e;
        }
        return $this->output(['reference' => $reference, 'status' => 'pending'], 201);
    }

    #[Route('/admin/session', methods: ['GET'])]
    public function session(Request $request): JsonResponse
    {
        return $this->output(['user' => $this->user($request)]);
    }

    #[Route('/admin/login', methods: ['POST'])]
    public function login(Request $request): JsonResponse
    {
        try {
            $data = $this->payload($request);
        } catch (\Throwable) {
            return $this->output(['error' => 'Demande invalide.'], 400);
        }

        $pdo = $this->database->get();
        $key = hash_hmac('sha256', $request->getClientIp() ?? 'unknown', $this->getParameter('kernel.secret'));

        $pdo->beginTransaction();
        try {
            $pdo->prepare('INSERT IGNORE INTO login_attempts (ip_hash, attempts, window_start) VALUES (?, 0, ?)')->execute([$key, time()]);
            $q = $pdo->prepare('SELECT * FROM login_attempts WHERE ip_hash = ? FOR UPDATE');
            $q->execute([$key]);
            $attempt = $q->fetch();
            if ((int) $attempt['window_start'] < time() - 900) {
                $attempt['attempts'] = 0;
                $pdo->prepare('UPDATE login_attempts SET attempts = 0, window_start = ? WHERE ip_hash = ?')->execute([time(), $key]);
            }
            if ((int) $attempt['attempts'] >= 10) {
                $pdo->commit();
                return $this->output(['error' => 'Trop de tentatives. Réessaie dans quinze minutes.'], 429);
            }
            $pdo->prepare('UPDATE login_attempts SET attempts = attempts + 1 WHERE ip_hash = ?')->execute([$key]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $q = $pdo->prepare('SELECT * FROM admins WHERE email = ?');
        $q->execute([strtolower((string) ($data['email'] ?? ''))]);
        $admin = $q->fetch();

        $hasher = new NativePasswordHasher();
        // Always verify against a valid bcrypt hash, even for an unknown email, so a
        // wrong email and a wrong password take the same amount of time to reject.
        $password = is_string($data['password'] ?? null) ? substr($data['password'], 0, 256) : '';
        $valid = $hasher->verify($admin['password_hash'] ?? '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.', $password);
        if (!$admin || !$valid) {
            return $this->output(['error' => 'Email ou mot de passe incorrect.'], 401);
        }

        $pdo->prepare('DELETE FROM login_attempts WHERE ip_hash = ?')->execute([$key]);
        $session = $request->getSession();
        $session->migrate(true);
        $session->set('admin_email', $admin['email']);
        $session->set('admin_expires', time() + 28800);
        return $this->output(['user' => ['email' => $admin['email']]]);
    }

    #[Route('/admin/logout', methods: ['POST'])]
    public function logout(Request $request): JsonResponse
    {
        if (!$this->user($request)) {
            return $this->output(['error' => 'Connexion requise.'], 401);
        }
        try {
            $this->payload($request);
        } catch (\Throwable) {
            return $this->output(['error' => 'Demande invalide.'], 400);
        }
        $request->getSession()->invalidate();
        return $this->output(['ok' => true]);
    }

    #[Route('/admin/registrations', methods: ['GET'])]
    public function registrations(Request $request): JsonResponse
    {
        if (!$this->user($request)) {
            return $this->output(['error' => 'Connecte-toi à l’espace organisateur.'], 401);
        }
        $rows = $this->database->get()->query('SELECT * FROM registrations ORDER BY createdAt DESC')->fetchAll();
        foreach ($rows as &$row) {
            $row['imageConsent'] = (bool) $row['imageConsent'];
        }
        return $this->output(['registrations' => $rows]);
    }

    #[Route('/admin/registrations/{id}', methods: ['PATCH'])]
    public function update(string $id, Request $request): JsonResponse
    {
        if (!$this->user($request)) {
            return $this->output(['error' => 'Connecte-toi à l’espace organisateur.'], 401);
        }
        try {
            $data = $this->payload($request);
        } catch (\Throwable) {
            return $this->output(['error' => 'Demande invalide.'], 400);
        }
        if (!in_array($data['status'] ?? null, ['pending', 'accepted', 'rejected'], true)) {
            return $this->output(['error' => 'Statut invalide.'], 422);
        }

        $pdo = $this->database->get();
        $q = $pdo->prepare('SELECT category FROM registrations WHERE id = ?');
        $q->execute([$id]);
        $category = $q->fetchColumn();
        if (!$category) {
            return $this->output(['error' => 'Inscription introuvable.'], 404);
        }

        $pdo->beginTransaction();
        try {
            // Lock the category's quota row first: two admins accepting at the same
            // time cannot both squeeze past the capacity check below.
            $q = $pdo->prepare('SELECT capacity FROM quotas WHERE category = ? FOR UPDATE');
            $q->execute([$category]);
            $capacity = (int) $q->fetchColumn();

            $q = $pdo->prepare('SELECT * FROM registrations WHERE id = ? FOR UPDATE');
            $q->execute([$id]);
            $row = $q->fetch();
            if (!$row) {
                $pdo->rollBack();
                return $this->output(['error' => 'Inscription introuvable.'], 404);
            }

            if ($data['status'] === 'accepted' && $row['status'] !== 'accepted') {
                $q = $pdo->prepare("SELECT COUNT(*) FROM registrations WHERE category = ? AND status = 'accepted'");
                $q->execute([$category]);
                if ((int) $q->fetchColumn() >= $capacity) {
                    $pdo->rollBack();
                    return $this->output(['error' => 'Cette session est complète. Impossible d’accepter une place supplémentaire.'], 409);
                }
            }

            $pdo->prepare('UPDATE registrations SET status = ? WHERE id = ?')->execute([$data['status'], $id]);
            $pdo->commit();
            return $this->output(['ok' => true]);
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}
