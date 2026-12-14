<?php

namespace App;

final class Database
{
    private ?\PDO $connection = null;

    public function __construct(private string $dsn, private string $user, private string $password)
    {
    }

    public function get(): \PDO
    {
        return $this->connection ??= new \PDO($this->dsn, $this->user, $this->password, [
            \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
            \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
            \PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
}
