import defaultAvatar from '../../assets/mainview/default_avatar.png';

// The onboarding avatar crops, reused wherever the user's avatar is shown
// (Main View, Timer In Progress, Overall Score, Records).
const humanAvatarModules  = import.meta.glob('../../assets/onboarding/humans/human_*.png',  { eager: true, import: 'default' }) as Record<string, string>;
const animalAvatarModules = import.meta.glob('../../assets/onboarding/animals/avatar_*.png', { eager: true, import: 'default' }) as Record<string, string>;

/** The avatar the user picked during onboarding, or the default one if they skipped. */
export function avatarSrc(avatarType: string, avatarId: number): string {
  if (avatarType === 'human') {
    const key = Object.keys(humanAvatarModules).find(k => k.endsWith(`human_${avatarId}.png`));
    if (key) return humanAvatarModules[key];
  } else if (avatarType === 'animal') {
    const key = Object.keys(animalAvatarModules).find(k => k.endsWith(`avatar_${avatarId}.png`));
    if (key) return animalAvatarModules[key];
  }
  return defaultAvatar;
}
