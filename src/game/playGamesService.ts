import { Capacitor, registerPlugin } from '@capacitor/core';
import { SaveData } from './storage';

interface PlayGamesPluginInterface {
  isSignedIn(): Promise<{ signedIn: boolean; playerName?: string; playerId?: string; errorCode?: number; errorMessage?: string }>;
  signIn(): Promise<{ signedIn: boolean; playerName?: string; playerId?: string; errorCode?: number; errorMessage?: string }>;
  saveGame(options: { data: string; description?: string }): Promise<{ ok: boolean }>;
  loadGame(): Promise<{ data: string }>;
}

const PlayGamesNative = registerPlugin<PlayGamesPluginInterface>('PlayGames');

export interface PlayGamesUser {
  playerName: string;
  playerId?: string;
}

export function isPlayGamesAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function checkPlayGamesSignIn(): Promise<PlayGamesUser | null> {
  if (!isPlayGamesAvailable()) return null;
  try {
    const res = await PlayGamesNative.isSignedIn();
    if (res.signedIn) {
      return {
        playerName: res.playerName || 'Play Games Player',
        playerId: res.playerId,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function signInPlayGames(): Promise<{
  ok: boolean;
  user?: PlayGamesUser;
  error?: string;
}> {
  if (!isPlayGamesAvailable()) {
    return {
      ok: false,
      error: 'Google Play Games runs inside the installed Android APK. Use Firebase Cloud Save on web.',
    };
  }
  try {
    const res = await PlayGamesNative.signIn();
    if (res.signedIn) {
      return {
        ok: true,
        user: {
          playerName: res.playerName || 'Play Games Player',
          playerId: res.playerId,
        },
      };
    }
    const code = res.errorCode;
    if (code === 10 || code === 26502) {
      return {
        ok: false,
        error: `Play Games config error (code ${code}): Link package com.divine.bunsnroses + SHA-1 in Google Play Console → Play Games Services → Setup.`,
      };
    }
    if (code === 7) {
      return { ok: false, error: 'Network error (code 7). Check internet connection & retry.' };
    }
    if (code === 4) {
      return { ok: false, error: 'Sign-in required (code 4): Add your Gmail as a Tester in Google Play Console → Play Games Services.' };
    }
    return {
      ok: false,
      error: res.errorMessage
        ? `Play Games error${code ? ` (code ${code})` : ''}: ${res.errorMessage}`
        : 'Sign-in cancelled or Play Games app not configured in Google Play Console (add com.divine.bunsnroses + SHA-1 + Tester).',
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: (err as { message?: string })?.message || 'Google Play Games sign-in failed.',
    };
  }
}

export async function saveToPlayGames(data: SaveData): Promise<{ ok: boolean; error?: string }> {
  if (!isPlayGamesAvailable()) {
    return { ok: false, error: 'Available in Android app only.' };
  }
  try {
    await PlayGamesNative.saveGame({
      data: JSON.stringify(data),
      description: `Buns N Roses · Lv ${data.level ?? 1} · Day ${data.globalDay}`,
    });
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: (err as { message?: string })?.message || 'Could not save to Google Play Games.',
    };
  }
}

export async function loadFromPlayGames(): Promise<{
  ok: boolean;
  data?: SaveData;
  error?: string;
}> {
  if (!isPlayGamesAvailable()) {
    return { ok: false, error: 'Available in Android app only.' };
  }
  try {
    const res = await PlayGamesNative.loadGame();
    if (!res.data) return { ok: false, error: 'No Play Games save found yet.' };
    const parsed = JSON.parse(res.data) as SaveData;
    return { ok: true, data: parsed };
  } catch (err: unknown) {
    return {
      ok: false,
      error: (err as { message?: string })?.message || 'No Play Games save found yet.',
    };
  }
}
