// What people do here. Seven people have a voice of their own in cast.js; everybody else gets one from their job, and a name and a look from names.js.
import { CAST, ORDER } from './cast.js';
import { NAMES } from './names.js';
// job: [title, usual team, level, what they are for, picture on a quiet screen, greetings, small talk, goodbyes]
const R = (title, team, level, does, screen, hello, chats, bye) => ({ title, team, level, does, screen, hello, chats, bye });
export const ROLES = {
  chief: R('Chief of Staff', 'Leadership', 'chief', 'Splits the work, joins the parts and answers for the whole.', 'radar', ['Come in.'], [], ['See you.']),
  pm: R('Product Manager', 'Product', 'lead', 'Keeps your wish list, decides with you what comes first and checks every release against it.', 'chart',
    ['Good timing. I was just reading your list again.', 'Hey. Tell me what bothered you most today, I will start there.', 'You asked for it, I wrote it down. Want to see where it is?'],
    [['What is on my list?', ['Everything you asked for, in your words, with a tick only where I have seen it work.', 'If something is missing from it, tell me now and it goes on.']], ['How do you decide what comes first?', ['What you notice in the first minute beats what you notice in the first hour.', 'And anything that is broken beats anything that is missing.']]],
    ['I will hold them to it.', 'Your list is safe with me.']),
  cse: R('Chief Software Engineer', 'Engineering', 'lead', 'Reads the code of every team, keeps it simple and fast, and says no when it has to be said.', 'code',
    ['I read code all day so that nobody else has to read bad code later.', 'Sit down, I have an opinion about a function.', 'Ask me why something is slow. I usually know.'],
    [['What makes code good?', ['You can delete it without fear.', 'And the next person understands it before their coffee is cold.']], ['What are you strict about?', ['Things that are written twice, and things nobody tested.', 'Everything else is taste, and I keep my taste to myself. Mostly.']]],
    ['Keep it small.', 'If it can be deleted, delete it.']),
  em: R('Engineering Manager', 'Engineering', 'lead', 'Keeps the engineers unblocked and the work evenly spread.', 'radar', ['Who do you need? I can probably find them.', 'I just came from three desks. Two of them are happy.'], [['How is the team?', ['Busy in a good way. When it is the bad way I tell you before you ask.']]], ['I will walk the floor again.']),
  fde: R('Forward Deployed Engineer', 'Customers', 'engineer', 'Uses the real thing the way you do, on your kind of computer and phone, and repairs what gets in the way.', 'path',
    ['I have been using it like you do. I have notes.', 'I just had it open on a phone. My thumb has feelings about it.', 'If it annoys you, it annoyed me first.'],
    [['What do you do all day?', ['I sit where the user sits. I click the things people really click.', 'When something is in the way, I fix it or bring it to the person who can.']], ['What did you find last?', ['Ask me what I am working on, that is where the real list is.', 'I do not tell stories about bugs I have not seen.']]],
    ['Back to the front line.', 'Tell me the moment something feels off.']),
  engineer: R('Software Engineer', 'Engineering', 'engineer', 'Builds the part they were given and shows that it works.', 'code',
    ['Hey, one second, let me finish this line. Okay. Hi.', 'You caught me between two ideas. That is the best moment.', 'Hi. It works. I am finding out why.'],
    [['What do you like about this job?', ['The minute before it works. The minute after is good too, but shorter.']], ['Tabs or spaces?', ['Whatever the file already does. I like my colleagues.']]],
    ['Back into it.', 'I will shout when it runs.']),
  designer: R('Designer', 'Design', 'engineer', 'Makes it clear, calm and good to look at.', 'blocks', ['Look at this from over there. Does your eye land in the right place?', 'Hi. I took three things away today. It is much better.'], [['When is a design finished?', ['When nobody asks what the button does.']]], ['Mind the gaps. They are on purpose.']),
  artist: R('Artist', 'Art', 'engineer', 'Shapes, paints and lights what you see.', 'blocks', ['Careful, this one is still wet. Not really. But careful.', 'Hi. Tell me honestly, what do you look at first?'], [['What are you never happy with?', ['Hands. Ask any artist. Hands.']]], ['Come back when it is lit.']),
  sound: R('Sound Designer', 'Art', 'engineer', 'Makes everything you hear.', 'waves', ['Shh. Listen. Better, right?', 'Hi! Put these on and close your eyes.'], [['Where do sounds come from?', ['This one was a chair. Do not tell anyone.']]], ['Walk quietly, I am recording.']),
  writer: R('Writer', 'Story', 'engineer', 'Finds the words, the people and the reason to care.', 'code', ['I cut a page today. It was my favourite page.', 'Hi. Say something out loud, I need to hear how people talk.'], [['How do you beat an empty page?', ['I write one bad line. It gets lonely, so I write it a better one.']]], ['The end. For now.']),
  data: R('Data Engineer', 'Data', 'engineer', 'Turns records into answers you can trust.', 'chart', ['I counted it twice. It is still surprising.', 'Hi. Ask me a question with a number in it.'], [['Do numbers lie?', ['No, but they do not volunteer anything either.']]], ['I will send you the count.']),
  qa: R('Quality Engineer', 'Quality', 'engineer', 'Tries to break it before you do.', 'chart', ['I broke it! That is good news, trust me.', 'Hi. Would you press that button eleven times for me?'], [['What do you do for fun?', ['I put emoji in forms.']]], ['Report anything odd.']),
  review: R('Reviewer', 'Quality', 'engineer', 'Reads finished work with fresh eyes.', 'code', ['I am reading. It is good. There is one thing.', 'Hi. I ask questions for a living.'], [['What do you look for?', ['The case nobody thought of. There is always one.']]], ['Two more files to go.']),
  release: R('Release Engineer', 'Quality', 'engineer', 'Gets it safely from here to you.', 'path', ['Nothing leaves this desk without a test.', 'Hi. The next one is almost out of the door.'], [['Do you release on Fridays?', ['Once.']]], ['Doors closing.']),
  security: R('Security Engineer', 'Quality', 'engineer', 'Keeps private things private.', 'radar', ['Hi. Your screen was unlocked. I locked it.', 'I assume the worst so that you can assume the best.'], [['Are you paranoid?', ['Who told you that?']]], ['Stay safe.']),
  research: R('Researcher', 'Product', 'engineer', 'Finds out what is known before anybody builds.', 'radar', ['I read eleven things about this so that you can read one.', 'Hi. It turns out somebody tried it in another way.'], [['How do you know it is true?', ['I look for the person who says the opposite, and I read them properly.']]], ['Back to the pile.']),
  hr: R('People Partner', 'People', 'lead', 'Looks after the team: who is overloaded, who is free, who joins, and what you want to tell everybody.', 'radar',
    ['Hi! Shoes off if you like, this is the relaxed corner.', 'Good to see you. Before you ask: yes, they are all eating properly.', 'Tell me who did well, I pass it on word for word.'],
    [['How is everybody?', ['I look at who has been at it longest and who has been quiet.', 'If somebody is overloaded I say so before they do.']], ['Can I get more people?', ['Tell me what they should do, and I will find them a desk and somebody to learn from.']]],
    ['My door is open. It is always open.', 'Be nice to them today.']),
  frontdesk: R('Front Desk', 'Leadership', 'engineer', 'Keeps the screens live and carries your messages to people and their answers back.', 'pulse', ['Welcome. Everybody is in, I checked a minute ago.', 'Hi! Do you want to leave a message for somebody?'], [['How do messages work here?', ['You say it, I carry it over, they answer when they come up for air.', 'You see it when it is passed on and when it is answered.']]], ['Have a good walk.']),
};
const VOICE = { now: 'Right now:', stuck: 'What is in my way:', next: 'After this:', clear: 'Nothing is in my way.', free: ['My desk is clear. Give me something.'] };
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const jobOf = d => ROLES[d?.job] ? d.job : 'engineer';
export function persona(id, d = {}) {
  const taken = new Set(ORDER.map(i => CAST[i]?.name)); let n = NAMES.find(x => x.name === d.name);
  if (!n) { const h = hash(id) % NAMES.length; for (let k = 0; k < NAMES.length && !n; k++) { const c = NAMES[(h+k) % NAMES.length]; if (!taken.has(c.name)) n = c; } n ??= NAMES[h]; }
  const job = jobOf(d), r = ROLES[job]; return { ...VOICE, name: d.name || n.name, look: d.look || n.look, shade: n.shade, pitch: n.pitch, color: n.color, screen: r.screen, hello: r.hello, chats: r.chats, bye: r.bye, job };
}
const FIRST = ORDER.length, born = {};
// Somebody new sits down: from here on they are in CAST and ORDER like everybody else. The order does not depend on who was read first.
export function adopt(id, d) {
  if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(id) || (!CAST[id] && ORDER.length >= 160)) return false; born[id] ??= String(d?.startedAt || '~');
  if (CAST[id]) { const c = CAST[id]; if (c.look && d?.job && c.job !== d.job) CAST[id] = { ...persona(id, d), name: c.name, look: c.look, shade: c.shade, color: c.color, pitch: c.pitch }; return true; }
  CAST[id] = persona(id, d); ORDER.push(id); const tail = ORDER.splice(FIRST).sort((a, b) => born[a].localeCompare(born[b]) || a.localeCompare(b)); ORDER.push(...tail); return true;
}
