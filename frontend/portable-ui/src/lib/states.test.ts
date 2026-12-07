// The standard states (lib/states.ts): every kind's states are said in a word, a tone and an icon, and the state under way draws the spinner.
import { describe, expect, it } from 'vitest';
import { ACTIVITY, ANSWER, CHECK, DEPLOY, RUN, SEND, STATES, stateLook } from './states';
import { TONES } from './tone';

describe('the standard states', () => {
  it('has its kinds, with the states the widgets say', () => {
    expect(Object.keys(ACTIVITY)).toEqual(['working', 'waiting', 'signin', 'idle', 'stopped', 'paused', 'off']);
    expect(Object.keys(DEPLOY)).toEqual(['up', 'live', 'replaced', 'down', 'building', 'deploying', 'starting', 'stopped', 'unset']);
    expect(Object.keys(RUN)).toEqual(['queued', 'running', 'completed', 'failed', 'failing', 'cancelled', 'unfinished']);
    expect(Object.keys(CHECK)).toEqual(['passed', 'failed', 'flaky', 'skipped']);
    expect(Object.keys(SEND)).toEqual(['sending', 'sent', 'notSent']);
    expect(Object.keys(ANSWER)).toEqual(['waiting', 'pending', 'allowed', 'approved', 'denied', 'declined', 'answered', 'dismissed']);
    expect(Object.keys(STATES)).toEqual(['activity', 'deploy', 'run', 'check', 'send', 'answer', 'membership', 'due', 'call', 'grant', 'room']);
  });

  it('gives every state a word, a tone the kit knows and an icon', () => {
    for (const kind of Object.values(STATES)) {
      for (const look of Object.values(kind)) {
        expect(look.word).toMatch(/^[A-Z]/);
        expect(TONES).toContain(look.tone);
        expect(look.icon === 'spinner' || typeof look.icon === 'object' || typeof look.icon === 'function').toBe(true);
      }
    }
  });

  it('draws the spinner, never a pulse, for every state under way', () => {
    expect(stateLook('activity', 'working').icon).toBe('spinner');
    expect(stateLook('deploy', 'building').icon).toBe('spinner');
    expect(stateLook('run', 'running').icon).toBe('spinner');
    expect(stateLook('deploy', 'deploying').icon).toBe('spinner');
    expect(stateLook('deploy', 'starting').icon).toBe('spinner');
    expect(stateLook('send', 'sending').icon).toBe('spinner');
    expect(stateLook('deploy', 'live').icon).not.toBe('spinner');
    expect(stateLook('run', 'completed').icon).not.toBe('spinner');
  });

  it('says a state in its tone: done is ok, failed is bad, a warning is warn', () => {
    expect(stateLook('run', 'completed').tone).toBe('ok');
    expect(stateLook('run', 'failed').tone).toBe('bad');
    expect(stateLook('check', 'flaky').tone).toBe('warn');
    expect(stateLook('activity', 'waiting')).toMatchObject({ word: 'Waiting for you', tone: 'warn' });
  });
});
