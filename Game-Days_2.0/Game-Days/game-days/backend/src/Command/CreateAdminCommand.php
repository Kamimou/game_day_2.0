<?php

namespace App\Command;

use App\Database;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\PasswordHasher\Hasher\NativePasswordHasher;

#[AsCommand(name: 'app:create-admin', description: 'Créer un compte organisateur')]
final class CreateAdminCommand extends Command
{
    public function __construct(private Database $database)
    {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $email = strtolower(trim($io->ask('Email de l’organisateur')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $io->error('Email invalide.');
            return Command::FAILURE;
        }

        $password = $io->askHidden('Mot de passe (12 caractères minimum)');
        if (!is_string($password) || strlen($password) < 12 || strlen($password) > 256) {
            $io->error('Le mot de passe doit contenir entre 12 et 256 caractères.');
            return Command::FAILURE;
        }

        $hash = (new NativePasswordHasher())->hash($password);
        try {
            $this->database->get()->prepare('INSERT INTO admins (email, password_hash) VALUES (?, ?)')->execute([$email, $hash]);
        } catch (\PDOException $e) {
            if ($e->getCode() === '23000') {
                $io->error('Ce compte existe déjà.');
                return Command::FAILURE;
            }
            throw $e;
        }

        $io->success('Compte créé.');
        return Command::SUCCESS;
    }
}
