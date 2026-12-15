export function isPlatformOwner(value) {
  return value === true;
}

export function canAccessPlatform(isOwner) {
  return isPlatformOwner(isOwner);
}

export function resolvePlatformRoute(route, isOwner) {
  if (route !== 'platform') return route;
  return canAccessPlatform(isOwner) ? 'platform' : 'overview';
}
