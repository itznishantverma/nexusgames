import { WeaponType, AmmoType, type WeaponDef } from './types';

export const WEAPON_DEFS: WeaponDef[] = [
  {
    name: 'P92',
    type: WeaponType.Pistol,
    ammoType: AmmoType.Nine,
    damage: 14,
    headshotMult: 1.8,
    fireRate: 280,
    bulletSpeed: 18,
    spread: 0.06,
    magSize: 15,
    reloadTime: 1200,
    range: 350,
    tier: 1,
  },
  {
    name: 'S686',
    type: WeaponType.Shotgun,
    ammoType: AmmoType.Twelve,
    damage: 9,
    headshotMult: 1.5,
    fireRate: 600,
    bulletSpeed: 16,
    spread: 0.18,
    magSize: 2,
    reloadTime: 2000,
    range: 180,
    tier: 1,
    pellets: 6,
  },
  {
    name: 'UMP45',
    type: WeaponType.SMG,
    ammoType: AmmoType.Nine,
    damage: 16,
    headshotMult: 1.6,
    fireRate: 140,
    bulletSpeed: 20,
    spread: 0.08,
    magSize: 25,
    reloadTime: 1800,
    range: 300,
    tier: 2,
  },
  {
    name: 'M416',
    type: WeaponType.AR,
    ammoType: AmmoType.FiveFive,
    damage: 20,
    headshotMult: 1.8,
    fireRate: 120,
    bulletSpeed: 24,
    spread: 0.05,
    magSize: 30,
    reloadTime: 2100,
    range: 450,
    tier: 2,
  },
  {
    name: 'AKM',
    type: WeaponType.AR,
    ammoType: AmmoType.SevenSix,
    damage: 24,
    headshotMult: 1.8,
    fireRate: 150,
    bulletSpeed: 22,
    spread: 0.07,
    magSize: 30,
    reloadTime: 2200,
    range: 420,
    tier: 2,
  },
  {
    name: 'Mini14',
    type: WeaponType.DMR,
    ammoType: AmmoType.FiveFive,
    damage: 32,
    headshotMult: 2.0,
    fireRate: 300,
    bulletSpeed: 28,
    spread: 0.03,
    magSize: 20,
    reloadTime: 2400,
    range: 550,
    tier: 3,
  },
  {
    name: 'Kar98',
    type: WeaponType.Sniper,
    ammoType: AmmoType.SevenSix,
    damage: 55,
    headshotMult: 2.5,
    fireRate: 1200,
    bulletSpeed: 32,
    spread: 0.01,
    magSize: 5,
    reloadTime: 3000,
    range: 700,
    tier: 3,
  },
];

export function getWeaponDef(index: number): WeaponDef {
  return WEAPON_DEFS[index];
}

export function damageAfterArmor(baseDmg: number, armorTier: number, helmetTier: number, isHeadshot: boolean): number {
  const reduction = isHeadshot
    ? helmetTier * 0.12
    : armorTier * 0.1;
  return Math.max(1, Math.round(baseDmg * (1 - reduction)));
}

export function getAmmoColor(type: AmmoType): string {
  switch (type) {
    case AmmoType.Nine: return '#f59e0b';
    case AmmoType.Twelve: return '#ef4444';
    case AmmoType.FiveFive: return '#10b981';
    case AmmoType.SevenSix: return '#3b82f6';
  }
}

export function getWeaponColor(tier: number): string {
  switch (tier) {
    case 1: return '#94a3b8';
    case 2: return '#06b6d4';
    case 3: return '#f59e0b';
    default: return '#94a3b8';
  }
}

export function getTierName(tier: number): string {
  switch (tier) {
    case 1: return 'Common';
    case 2: return 'Rare';
    case 3: return 'Epic';
    default: return '';
  }
}
