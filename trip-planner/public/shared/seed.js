// Starter plan loaded the first time the site runs. Everything here is editable in the app.

export const READINESS = [
  { key: 'passport', label: 'Passport valid 6+ months after trip' },
  { key: 'flights', label: 'Flights booked' },
  { key: 'china', label: 'China entry sorted (visa or transit plan)' },
  { key: 'insurance', label: 'Travel insurance' },
  { key: 'data', label: 'eSIM / data plan that works in China' },
  { key: 'pay', label: 'Alipay or WeChat Pay set up' },
  { key: 'vjw', label: 'Visit Japan Web completed' },
];

export const CATEGORIES = ['Food', 'Culture', 'Nature', 'Views', 'Nightlife', 'Theme park', 'Shopping'];

let n = 0;
const id = (p) => `${p}-seed-${++n}`;

const deadlines = [
  ['Lock dates and who\'s coming', 160, 'Group', 'Vote on the Dates page. The working plan is about two weeks after MSU and U-M graduation (May 7–9, 2027), leaving on a Tuesday or Wednesday. Midweek flights are usually cheaper.'],
  ['Everyone checks their passport', 150, 'Docs', 'Both countries expect a passport valid well past your stay, and China wants 6+ months plus blank visa pages. Renewals can take weeks, so start now if yours is close.'],
  ['Set Google Flights price alerts', 150, 'Flights', 'Track your home airport to Tokyo and to the big Chinese hubs (Beijing, Shanghai) so you know what a good fare looks like before you buy.'],
  ['Pick the cities', 130, 'Group', 'Suggest and vote on stops first, then turn the winners into a route in Trip settings.'],
  ['Decide how we enter China', 120, 'Docs', 'US passport holders need a tourist (L) visa for a normal trip. The alternative is 240-hour visa-free transit: arriving from a third country (like Japan) and flying on to another (home) within 10 days, through designated ports. Confirm the current rules on the Chinese embassy site before relying on it.'],
  ['Book international flights', 110, 'Flights', 'The usual sweet spot for Japan is about 3–6 months out. Look at open-jaw tickets: into one country, home from the other. With 10 people, ask airlines about group fares, or book in batches of 2–4 so one sold-out fare class doesn\'t hold everyone up.'],
  ['Book places to stay for 10', 100, 'Stays', 'Two or three large apartments per city often beat ten hotel rooms on price and fun.'],
  ['Apply for China visas (if not using transit)', 75, 'Docs', 'Apply through the Chinese Visa Application Service Center. Leave several weeks for appointments and shipping your passport back.'],
  ['Buy travel insurance', 45, 'Docs', 'Make sure it covers both countries, medical evacuation and trip interruption.'],
  ['Book timed-entry tickets', 30, 'Tickets', 'Many popular sights sell timed tickets that run out. Check each voted stop\'s booking note.'],
  ['Reserve train seats between cities', 25, 'Transport', 'Shinkansen reserved seats open one month before travel. Chinese high-speed rail tickets open about 15 days ahead and need passport numbers.'],
  ['Set up Alipay / WeChat Pay and data', 21, 'Money', 'Most of mainland China pays by phone. Link a foreign card in Alipay or WeChat Pay before you leave. Google, WhatsApp and Instagram are blocked on Chinese networks; ask your eSIM or roaming provider how their service handles that.'],
  ['Visit Japan Web (immigration + customs)', 3, 'Docs', 'Fill it in online and screenshot the QR codes for arrival.'],
].map(([title, offset, category, detail]) => ({ id: id('dl'), title, offset, category, detail, owner: '', done: false }));

const dateIdea = (start, end, note) => ({ id: id('dt'), start, end, note, votes: {}, createdBy: 'Planner' });

export function seedState() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settings: {
      tripName: 'Japan + China',
      startDate: '2027-05-25',
      endDate: '2027-06-08',
      datesTentative: true,
      route: [],
    },
    crew: [],
    deadlines,
    stops: [],
    events: [],
    dateIdeas: [
      dateIdea('2027-05-25', '2027-06-08', 'Tuesday to Tuesday, about two weeks after graduation weekend.'),
      dateIdea('2027-05-26', '2027-06-09', 'Wednesday to Wednesday.'),
    ],
    flights: [],
    notes: [
      { id: id('nt'), text: 'This is our one place for the trip. Pick your name at the top, add your dates on the Dates page, suggest places on Stops, and tick off your own checklist on the Crew page. If it\'s decided, it goes here, not in the group chat.', pinned: true, createdBy: 'Planner' },
    ],
  };
}
