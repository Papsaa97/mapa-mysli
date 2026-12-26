import { AXIS_IDS, type AxisProfileVector, type TestMode } from '../types/mindMap';

export const MAX_SHARE_NAME_LENGTH = 24;
const LINK_VERSION = '1';
const HASH_KEY = 'mapa';
const NAME_STORAGE_KEY = 'mapa-mysli:v1:share-name';

export interface SharedProfile {
  name: string;
  mode: TestMode;
  vector: AxisProfileVector;
}

export function cleanShareName(raw: string): string {
  return Array.from(
    raw
      .normalize('NFC')
      .replace(/[\p{C}<>]/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .slice(0, MAX_SHARE_NAME_LENGTH)
    .join('')
    .trim();
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/**
 * Výsledek se vejde celý za křížek v adrese. Tuto část prohlížeč nikdy
 * neposílá na server, takže sdílení funguje bez jakéhokoli ukládání.
 * Odkaz nese jen osm výsledných čísel a přezdívku, ne jednotlivé odpovědi.
 */
export function encodeSharedProfile(profile: SharedProfile): string {
  const scores = AXIS_IDS.map((axisId) =>
    Math.round(Math.min(100, Math.max(0, profile.vector[axisId])))
      .toString(16)
      .padStart(2, '0'),
  ).join('');
  const mode = profile.mode === 'quick' ? 'r' : 'h';
  return [LINK_VERSION, mode, scores, toBase64Url(cleanShareName(profile.name))].join('.');
}

export function decodeSharedProfile(code: string): SharedProfile | null {
  if (code.length > 200) {
    return null;
  }
  const parts = code.split('.');
  if (parts.length !== 4) {
    return null;
  }
  const [version, mode, scores, encodedName] = parts;
  if (
    version !== LINK_VERSION ||
    (mode !== 'r' && mode !== 'h') ||
    !/^[0-9a-f]{16}$/.test(scores)
  ) {
    return null;
  }
  const vector = {} as AxisProfileVector;
  for (let i = 0; i < AXIS_IDS.length; i += 1) {
    const score = Number.parseInt(scores.slice(i * 2, i * 2 + 2), 16);
    if (score > 100) {
      return null;
    }
    vector[AXIS_IDS[i]] = score;
  }
  let name = '';
  try {
    name = cleanShareName(fromBase64Url(encodedName));
  } catch {
    return null;
  }
  return { name, mode: mode === 'r' ? 'quick' : 'deep', vector };
}

export function buildShareUrl(profile: SharedProfile): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#${HASH_KEY}=${encodeSharedProfile(profile)}`;
}

export function hasSharedHash(hash: string): boolean {
  return hash.startsWith(`#${HASH_KEY}=`);
}

export function readSharedHash(hash: string): SharedProfile | null {
  return hasSharedHash(hash)
    ? decodeSharedProfile(hash.slice(HASH_KEY.length + 2))
    : null;
}

const FRIEND_STORAGE_KEY = 'mapa-mysli:v1:friend';

/**
 * Odkazy uvnitř reportu přepisují část adresy za křížkem, proto si pozvánku
 * pamatuje i záložka. Po jejím zavření zmizí.
 */
export function rememberFriend(friend: SharedProfile | null): void {
  try {
    if (friend === null) {
      window.sessionStorage.removeItem(FRIEND_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(FRIEND_STORAGE_KEY, encodeSharedProfile(friend));
    }
  } catch {
    // Bez úložiště pozvánka přežije jen do obnovení stránky.
  }
}

export function recallFriend(): SharedProfile | null {
  try {
    return decodeSharedProfile(
      window.sessionStorage.getItem(FRIEND_STORAGE_KEY) ?? '',
    );
  } catch {
    return null;
  }
}

export function loadShareName(): string {
  try {
    return cleanShareName(window.localStorage.getItem(NAME_STORAGE_KEY) ?? '');
  } catch {
    return '';
  }
}

export function saveShareName(name: string): void {
  try {
    window.localStorage.setItem(NAME_STORAGE_KEY, cleanShareName(name));
  } catch {
    // Přezdívka je jen pohodlí navíc, bez úložiště se prostě nezapamatuje.
  }
}
