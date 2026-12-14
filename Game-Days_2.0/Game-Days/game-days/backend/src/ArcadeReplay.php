<?php

namespace App;

/**
 * Re-simulates a Neon Dodge run from its recorded inputs to compute the score
 * server-side, instead of trusting whatever number the browser sends.
 *
 * This mirrors frontend/src/arcade-engine.js (and the preview server's versioned
 * copies under preview/*-arcade-engine.mjs) tick for tick. $rulesVersion exists
 * because old, already-played runs must keep replaying under the rules they were
 * played with, even after the game gets new obstacles later.
 */
final class ArcadeReplay
{
    public function score(int $seed, mixed $inputs, mixed $ticks, int $rulesVersion = 7): int
    {
        if (
            !is_int($ticks) || $ticks < 1 || $ticks > 18000 ||
            !is_array($inputs) || count($inputs) < 1 || count($inputs) > 18000
        ) {
            throw new \InvalidArgumentException('Replay invalide');
        }

        $previous = -1;
        foreach ($inputs as $entry) {
            if (
                !is_array($entry) || count($entry) !== 2 || !isset($entry[0], $entry[1]) ||
                !is_int($entry[0]) || $entry[0] <= $previous || $entry[0] >= $ticks ||
                !is_int($entry[1]) || $entry[1] < 30 || $entry[1] > 970
            ) {
                throw new \InvalidArgumentException('Replay invalide');
            }
            $previous = $entry[0];
        }
        if ($inputs[0][0] !== 0) {
            throw new \InvalidArgumentException('Replay invalide');
        }

        $items = [];
        $score = 0.0;
        $spawn = 0;
        $yellowSpawn = 0;
        $blueSpawn = 0;
        $redSpawn = 0;
        $index = 0;
        $invincibleUntil = 0;
        $x = 500;
        $finished = false;

        // Same tiny LCG as the client, so a given seed spawns the exact same obstacles.
        $random = static function () use (&$seed): float {
            $seed = ($seed * 1664525 + 1013904223) & 0xffffffff;
            return $seed / 4294967296;
        };

        for ($tick = 0; $tick < $ticks; $tick++) {
            if (isset($inputs[$index]) && $inputs[$index][0] === $tick) {
                $x = $inputs[$index++][1];
            }

            $elapsed = $tick / 60;
            $density = $rulesVersion >= 5 && $tick >= 7200 ? max(0.48, 0.58 - ($elapsed - 120) * 0.001) : 1;
            $spawn++;

            // Purple obstacles, present since v1, thinning out after 2 minutes since v5.
            if (($rulesVersion >= 6 && $tick === 9000) || $spawn >= round((0.40 - min($elapsed * 0.0035, 0.19)) * 60 * $density)) {
                $spawn = 0;
                $items[] = ['x' => $random() * 740 + 30, 'y' => -30.0, 'bonus' => $random() < 0.28, 'color' => 'purple'];
                if ($rulesVersion >= 6 && $tick >= 9000) {
                    $items[] = ['x' => $random() * 740 + 30, 'y' => -30.0, 'bonus' => false, 'color' => 'purple'];
                }
            }

            // Yellow wave, added in v2, starts at 30s (tick 1800).
            if ($rulesVersion >= 2 && $tick >= 1800) {
                $yellowSpawn++;
                if ($tick === 1800 || ($rulesVersion >= 6 && $tick === 9000) || $yellowSpawn >= round(max(0.6, 0.9 - ($elapsed - 30) * 0.003) * 60 * $density)) {
                    $yellowSpawn = 0;
                    $items[] = ['x' => $random() * 740 + 30, 'y' => -30.0, 'bonus' => false, 'color' => 'yellow'];
                    if ($rulesVersion >= 6 && $tick >= 9000) {
                        $items[] = ['x' => $random() * 740 + 30, 'y' => -30.0, 'bonus' => false, 'color' => 'yellow'];
                    }
                }
            }

            // Blue wave, added in v2, starts at 1min (tick 3600).
            if ($rulesVersion >= 2 && $tick >= 3600) {
                $blueSpawn++;
                if ($tick === 3600 || ($rulesVersion >= 6 && $tick === 9000) || $blueSpawn >= round(max(0.7, 1.1 - ($elapsed - 60) * 0.003) * 60 * $density)) {
                    $blueSpawn = 0;
                    $items[] = ['x' => $random() * 740 + 30, 'y' => -30.0, 'bonus' => false, 'color' => 'blue'];
                    if ($rulesVersion >= 6 && $tick >= 9000) {
                        $items[] = ['x' => $random() * 740 + 30, 'y' => -30.0, 'bonus' => false, 'color' => 'blue'];
                    }
                }
            }

            // Red wave, added in v4, starts at 1min30 (tick 5400); these bounce sideways.
            if ($rulesVersion >= 4 && $tick >= 5400) {
                $redSpawn++;
                if ($tick === 5400 || ($rulesVersion >= 6 && $tick === 9000) || $redSpawn >= round(max(1.25, 1.8 - ($elapsed - 90) * 0.003) * 60 * $density)) {
                    $redSpawn = 0;
                    $items[] = ['x' => $random() * 720 + 40, 'y' => -30.0, 'bonus' => false, 'color' => 'red', 'vx' => ($random() < 0.5 ? -1 : 1) * (180 + $random() * 60)];
                    if ($rulesVersion >= 6 && $tick >= 9000) {
                        $items[] = ['x' => $random() * 720 + 40, 'y' => -30.0, 'bonus' => false, 'color' => 'red', 'vx' => ($random() < 0.5 ? -1 : 1) * (180 + $random() * 60)];
                    }
                }
            }

            // Rainbow invincibility ball, added in v7, every 30s on the dot.
            if ($rulesVersion >= 7) {
                if ($tick > 0 && $tick % 1800 === 0) {
                    $items[] = ['x' => $random() * 680 + 60, 'y' => -30.0, 'bonus' => false, 'power' => true, 'color' => 'rainbow'];
                }
                // Power-ups are checked for collision first, so invincibility picked up
                // this same frame already protects against obstacles spawned alongside it.
                $items = array_merge(
                    array_filter($items, static fn ($item) => $item['power'] ?? false),
                    array_filter($items, static fn ($item) => !($item['power'] ?? false)),
                );
            }

            foreach ($items as &$item) {
                if ($item['color'] === 'red') {
                    $item['x'] += $item['vx'] / 60;
                    if ($item['x'] < 28) {
                        $item['x'] = 56 - $item['x'];
                        $item['vx'] = abs($item['vx']);
                    } elseif ($item['x'] > 772) {
                        $item['x'] = 1544 - $item['x'];
                        $item['vx'] = -abs($item['vx']);
                    }
                }

                $multiplier = $item['color'] === 'yellow' ? 1.06
                    : ($item['color'] === 'blue' ? 1.12
                    : ($item['color'] === 'red' ? 0.9
                    : (($item['power'] ?? false) ? 0.8 : 1)));
                $item['y'] += (170 + min($elapsed * 6, 300)) * $multiplier / 60;

                $hitRadius = ($item['power'] ?? false) ? 32 : ($item['color'] === 'red' ? 22 : 28);
                if (abs($item['x'] - $x * 0.8) < $hitRadius && abs($item['y'] - 419) < 25) {
                    $item['y'] = 600;
                    if ($item['power'] ?? false) {
                        $invincibleUntil = $tick + 300;
                    } elseif ($item['bonus']) {
                        $score += 100;
                    } elseif ($tick >= $invincibleUntil) {
                        $finished = true;
                        break;
                    }
                }
            }
            unset($item);

            $items = array_values(array_filter($items, static fn ($item) => $item['y'] < 530));
            if (!$finished) {
                $score += 10 / 60;
            }
            if ($tick + 1 >= 18000) {
                $finished = true;
            }
            if ($finished && $tick !== $ticks - 1) {
                throw new \InvalidArgumentException('Replay terminé trop tôt');
            }
        }

        if (!$finished) {
            throw new \InvalidArgumentException('Partie non terminée');
        }
        return (int) floor($score);
    }
}
