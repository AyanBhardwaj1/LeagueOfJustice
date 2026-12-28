// Things you can do to somebody that really change how they work. What each one means stands here once: the words on the page, the pace, and the line the agent gets.
// Hands and faces are built elsewhere: room.S.you.gesture(name, person) moves your own hands, person.react(name) answers. Without them everything still works.
import { PACES } from './live.js';
export const ACTIONS = [
  { name: 'pat', label: 'Pat on the back', does: 'Works quicker from here on', pace: 'quick', kind: 'pat', says: ['That helps. Quicker it is.', 'Thank you. I will pick up the pace.'], text: 'The founder gave you a pat on the back. Good work, and please work quicker from here on: take the shortest good way, show a first result early, skip side work.' },
  { name: 'coffee', label: 'Bring a coffee', does: 'Fresh energy: works quicker', pace: 'quick', kind: 'pat', says: ['Oh, coffee. You are getting this sooner now.', 'Perfect. Give me a moment and watch me go.'], text: 'The founder brought you a coffee. Please work quicker from here on: take the shortest good way, show a first result early, skip side work.' },
  { name: 'slow', label: 'Take your time', does: 'Slows down, thinks more, checks everything twice', pace: 'careful', kind: 'pace', says: ['Good. I will think it through and check it twice.', 'Thank you. Slow and right, then.'], text: 'The founder says: take your time. Slow down, think longer before each step, and check the result twice before you call it done.' },
  { name: 'thumbs', label: 'Thumbs up', does: 'Says this was good, keep it so', pace: '', kind: 'pat', says: ['Noted. More of the same.', 'Good, then I keep going like this.'], text: 'The founder gave you a thumbs up: what you did last was good. Keep it so.' },
  { name: 'five', label: 'High five', does: 'Says well done, keep it so', pace: '', kind: 'pat', says: ['Yes! Same again, then.', 'That is how we do it.'], text: 'The founder gave you a high five: well done. Keep working the way you do now.' },
];
export const NORMAL = { name: 'normal', label: 'Back to normal', does: 'The usual pace again', pace: 'normal', kind: 'pace', text: 'The founder says: back to your normal pace.' };
export const actionOf = name => name === 'normal' ? NORMAL : ACTIONS.find(a => a.name === name) ?? null;
export const paceWords = { quick: 'Shortest good way, first results early', normal: 'The usual pace', careful: 'Thinks longer, checks everything twice' }, paceName = p => PACES[p] ?? PACES.normal;
// The message for the inbox
export const letter = (a, to) => ({ to, kind: a.kind, text: a.text, pace: a.pace });
const turn = {};
export const answerTo = a => { const all = a.says ?? ['All right.'], i = turn[a.name] = ((turn[a.name] ?? -1)+1)%all.length; return all[i]; };
// Your own hands, and their answer to it. The hand brings the answer with it when it arrives (you.js), so react is called here only when there is no hand.
// Somebody you talk to from afar is not standing in front of you: then neither. Nothing here may stop the message from going out.
export function show(app, a, person) { const r = app.room, you = r?.S?.you; if (!person || r?.byId?.[person.c?.id] !== person) return; try { if (you?.gesture) you.gesture(a.name, person); else person.react?.(a.name); } catch (e) { console.warn('gesture', e); } }
