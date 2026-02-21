import type { ComponentType } from 'react';
import type { GameComponentProps } from '../lib/types';
import SnakeGame from './SnakeGame';
import MemoryGame from './MemoryGame';
import SpaceShooter from './SpaceShooter';
import FlappyGame from './FlappyGame';
import WhackGame from './WhackGame';
import SliderPuzzle from './SliderPuzzle';
import BattleRoyale from './BattleRoyale';

export const gameRegistry: Record<string, ComponentType<GameComponentProps>> = {
  'snake': SnakeGame,
  'memory-match': MemoryGame,
  'space-shooter': SpaceShooter,
  'flappy': FlappyGame,
  'whack-a-mole': WhackGame,
  'slider-puzzle': SliderPuzzle,
  'battle-royale': BattleRoyale,
};
