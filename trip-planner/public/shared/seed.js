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
  ['Lock dates and who\'s coming', 240, 'Group', 'Avoid Japan\'s Golden Week (late April to early May) and China\'s national holidays (May 1–5 and Oct 1–7). Prices and crowds spike in both.'],
  ['Everyone checks their passport', 210, 'Docs', 'Both countries expect a passport valid well past your stay, and China wants 6+ months plus blank visa pages. Renewals can take weeks, so start now if yours is close.'],
  ['Set Google Flights price alerts', 200, 'Flights', 'Track your home airport to Tokyo (HND/NRT) and Beijing (PEK) or Shanghai (PVG) to home, so you can see what a good fare looks like before you buy.'],
  ['Decide how we enter China', 180, 'Docs', 'US passport holders need a tourist (L) visa for a normal trip. The alternative is 240-hour visa-free transit: arriving from a third country (Japan) and flying on to another (home) within 10 days, through designated ports. Our default route (Osaka → Shanghai, home from Beijing) is built for that, but confirm the current rules on the Chinese embassy site before relying on it.'],
  ['Book international flights', 150, 'Flights', 'The usual sweet spot for Japan is about 3–6 months out; go earlier for cherry blossom or autumn leaves. Book an open-jaw ticket: into Tokyo, home from Beijing. With 10 people, ask airlines about group fares (many treat 10+ travelers as a group), or book in batches of 2–4 so one sold-out fare class doesn\'t hold everyone up.'],
  ['Book places to stay for 10', 150, 'Stays', 'Tokyo and Kyoto fill early. Two or three large apartments or a ryokan buyout per city often beats ten hotel rooms on price and fun.'],
  ['Apply for China visas (if not using transit)', 90, 'Docs', 'Apply through the Chinese Visa Application Service Center. Leave several weeks for appointments and shipping your passport back.'],
  ['Buy travel insurance', 60, 'Docs', 'Make sure it covers both countries, medical evacuation and trip interruption.'],
  ['Book the Osaka → Shanghai flight', 60, 'Flights', 'Short regional flight; Spring, Juneyao, China Eastern and Peach often fly it. Check bag allowances on the cheap fares.'],
  ['Universal Studios Japan tickets + Express Pass', 45, 'Tickets', 'Express Passes sell out on busy days, and entry to Super Nintendo World can need a timed ticket.'],
  ['Ghibli Museum tickets (optional)', 40, 'Tickets', 'Tickets are usually released on the 10th of the month before your visit and sell out quickly.'],
  ['teamLab Planets and Shibuya Sky tickets', 30, 'Tickets', 'Both use timed entry. Book a sunset slot for Shibuya Sky.'],
  ['Reserve Shinkansen seats', 25, 'Transport', 'Reserved seats open one month before the travel date. Ten seats together go fast; get the "oversized baggage" seats if anyone brings big luggage.'],
  ['Set up Alipay / WeChat Pay and data', 21, 'Money', 'Most of mainland China pays by phone. Link a foreign card in Alipay or WeChat Pay before you leave. Google, WhatsApp and Instagram are blocked on Chinese networks; ask your eSIM or roaming provider how their service handles that.'],
  ['Arrange transport to Mutianyu Great Wall', 14, 'Transport', 'A private van for 10 is easier than public transit, and Mutianyu is less crowded than Badaling.'],
  ['Visit Japan Web (immigration + customs)', 3, 'Docs', 'Fill it in online and screenshot the QR codes for arrival.'],
  ['Book Shanghai → Beijing high-speed train', 3, 'Transport', 'Tickets usually open about 15 days before travel on 12306 or Trip.com. You need everyone\'s passport numbers.'],
  ['Book Forbidden City tickets', -7, 'Tickets', 'Tickets open about a week ahead, are tied to passport numbers, and sell out. Closed most Mondays.'],
].map(([title, offset, category, detail]) => ({ id: id('dl'), title, offset, category, detail, owner: '', done: false }));

const stop = (name, city, country, category, cost, blurb, booking = '') =>
  ({ id: id('st'), name, city, country, category, cost, blurb, booking, votes: {} });

const stops = [
  stop('Shibuya Crossing + Shibuya Sky', 'Tokyo', 'Japan', 'Views', '$$', 'The famous scramble from street level, then the open-air rooftop at sunset.', 'Timed tickets'),
  stop('Senso-ji and Asakusa', 'Tokyo', 'Japan', 'Culture', 'Free', 'Tokyo\'s oldest temple, with snack stalls along Nakamise street.'),
  stop('Tsukiji Outer Market', 'Tokyo', 'Japan', 'Food', '$$', 'Sushi, tamagoyaki and grilled scallops for breakfast. Go before 10am.'),
  stop('teamLab Planets', 'Tokyo', 'Japan', 'Culture', '$$', 'Walk-through digital art installations, partly in shin-deep water.', 'Timed tickets'),
  stop('Omoide Yokocho + Golden Gai', 'Tokyo', 'Japan', 'Nightlife', '$$', 'Tiny yakitori stalls and six-seat bars. Split into small groups.'),
  stop('Akihabara', 'Tokyo', 'Japan', 'Shopping', '$', 'Arcades, retro games, anime shops.'),
  stop('Ghibli Museum', 'Tokyo', 'Japan', 'Culture', '$', 'Small, charming museum in Mitaka.', 'Tickets on the 10th of the prior month'),
  stop('Hakone loop + onsen ryokan', 'Hakone', 'Japan', 'Nature', '$$$', 'Ropeway over volcanic vents, lake cruise, Mt Fuji views on clear days, a night in hot springs.'),
  stop('Fushimi Inari Taisha', 'Kyoto', 'Japan', 'Culture', 'Free', 'Thousands of red torii gates up the mountain. Go at 7am to beat crowds.'),
  stop('Arashiyama Bamboo Grove', 'Kyoto', 'Japan', 'Nature', 'Free', 'Bamboo forest plus the monkey park across the river.'),
  stop('Kiyomizu-dera + Higashiyama', 'Kyoto', 'Japan', 'Culture', '$', 'Hillside temple and old lanes down toward Gion.'),
  stop('Nara deer park + Todai-ji', 'Nara', 'Japan', 'Nature', '$', 'Bowing deer and a giant bronze Buddha. Easy half-day trip from Kyoto.'),
  stop('Dotonbori street food crawl', 'Osaka', 'Japan', 'Food', '$', 'Takoyaki, okonomiyaki, kushikatsu under the neon.'),
  stop('Universal Studios Japan', 'Osaka', 'Japan', 'Theme park', '$$$', 'Super Nintendo World and Harry Potter.', 'Express Pass sells out'),
  stop('Hiroshima + Miyajima', 'Hiroshima', 'Japan', 'Culture', '$$', 'Peace Memorial Museum and the floating torii. A long day trip by Shinkansen.'),
  stop('The Bund at night', 'Shanghai', 'China', 'Views', 'Free', 'Colonial waterfront facing the Lujiazui skyline.'),
  stop('Yu Garden + old town', 'Shanghai', 'China', 'Culture', '$', 'Classical garden and soup dumplings nearby.'),
  stop('Former French Concession', 'Shanghai', 'China', 'Food', '$$', 'Tree-lined streets, cafes and cocktail bars.'),
  stop('Mutianyu Great Wall', 'Beijing', 'China', 'Nature', '$$', 'Restored, less crowded section. Chairlift up, toboggan down.'),
  stop('Forbidden City', 'Beijing', 'China', 'Culture', '$', 'The imperial palace. Bring passports.', 'Tickets about 7 days ahead'),
  stop('Temple of Heaven', 'Beijing', 'China', 'Culture', '$', 'Locals doing tai chi and dancing in the early morning park.'),
  stop('Peking duck dinner', 'Beijing', 'China', 'Food', '$$', 'Book a big round table for 10.'),
  stop('Hutong rickshaw + Houhai', 'Beijing', 'China', 'Nightlife', '$', 'Old alleyways, then lakeside bars.'),
  stop('Terracotta Warriors', "Xi'an", 'China', 'Culture', '$$', 'Worth it if we add Xi\'an; about 4.5 hours from Beijing by high-speed train.'),
  stop('Chengdu Panda Base', 'Chengdu', 'China', 'Nature', '$', 'Giant pandas, best in the morning. Pairs with a hot pot night.'),
];

const ev = (day, start, end, title, location = '', notes = '', extra = {}) =>
  ({ id: id('ev'), day, start, end, title, location, notes, who: '', ...extra });

const events = [
  ev(1, '15:00', '16:30', 'Land in Tokyo, get Suica cards', 'Haneda / Narita airport', 'Add Suica to Apple Wallet or buy a Welcome Suica at the airport.'),
  ev(1, '18:00', '19:00', 'Check in', 'Shinjuku'),
  ev(1, '19:30', '21:30', 'Group dinner: yakitori alleys', 'Omoide Yokocho, Shinjuku'),
  ev(2, '08:00', '10:00', 'Breakfast at Tsukiji Outer Market', 'Tsukiji Outer Market'),
  ev(2, '10:30', '13:00', 'Senso-ji and Asakusa', 'Senso-ji, Asakusa'),
  ev(2, '15:00', '17:30', 'Akihabara arcades', 'Akihabara'),
  ev(2, '18:30', '20:00', 'Shibuya Sky at sunset', 'Shibuya Scramble Square', 'Timed tickets.'),
  ev(3, '10:00', '12:30', 'Meiji Jingu and Harajuku', 'Meiji Jingu'),
  ev(3, '14:00', '16:00', 'teamLab Planets', 'teamLab Planets, Toyosu', 'Wear shorts or roll-up pants.'),
  ev(3, '20:00', '23:00', 'Golden Gai bar hop', 'Golden Gai, Shinjuku', 'Bars are tiny; split into groups of 3–4.'),
  ev(4, '', '', 'Free day: split into small groups', '', 'Ideas: Ghibli Museum, Shimokitazawa thrifting, Odaiba, day trip to Kamakura.'),
  ev(5, '09:00', '10:30', 'Romancecar to Hakone', 'Shinjuku Station'),
  ev(5, '12:00', '17:00', 'Hakone loop: ropeway, Owakudani, Lake Ashi', 'Hakone', 'Hakone Freepass covers most of it.'),
  ev(5, '18:00', '21:00', 'Ryokan dinner and onsen', 'Hakone'),
  ev(6, '10:00', '12:30', 'Shinkansen to Kyoto', 'Odawara Station'),
  ev(6, '15:00', '17:30', 'Kiyomizu-dera and Higashiyama', 'Kiyomizu-dera'),
  ev(6, '19:00', '21:00', 'Evening walk in Gion', 'Gion, Kyoto'),
  ev(7, '07:00', '09:30', 'Fushimi Inari (go early)', 'Fushimi Inari Taisha'),
  ev(7, '11:30', '13:30', 'Lunch at Nishiki Market', 'Nishiki Market'),
  ev(7, '15:00', '16:30', 'Kinkaku-ji (Golden Pavilion)', 'Kinkaku-ji'),
  ev(8, '08:30', '11:00', 'Arashiyama Bamboo Grove', 'Arashiyama'),
  ev(8, '13:00', '17:30', 'Nara: deer park and Todai-ji', 'Nara Park'),
  ev(9, '10:00', '11:00', 'Train to Osaka', 'Kyoto Station'),
  ev(9, '14:00', '16:00', 'Osaka Castle', 'Osaka Castle Park'),
  ev(9, '18:00', '21:00', 'Dotonbori street food crawl', 'Dotonbori'),
  ev(10, '08:00', '20:00', 'Universal Studios Japan', 'Universal Studios Japan'),
  ev(11, '10:00', '12:30', 'Fly Osaka (KIX) to Shanghai (PVG)', 'Kansai International Airport', 'Times are Japan time.', { country: 'Japan' }),
  ev(11, '18:00', '20:00', 'The Bund at night', 'The Bund, Shanghai'),
  ev(12, '09:00', '11:30', 'Yu Garden and soup dumplings', 'Yu Garden'),
  ev(12, '13:00', '17:00', 'Former French Concession walk', 'Wukang Road, Shanghai'),
  ev(12, '19:00', '21:00', 'Shanghai Tower observation deck', 'Shanghai Tower'),
  ev(13, '09:00', '14:30', 'High-speed train to Beijing', 'Shanghai Hongqiao Station', 'Around 4.5–6 hours. Bring passports.'),
  ev(13, '18:00', '20:30', 'Peking duck dinner', 'Beijing'),
  ev(14, '07:30', '15:00', 'Mutianyu Great Wall', 'Mutianyu', 'Private van booked for 10.'),
  ev(14, '18:00', '22:00', 'Hutong rickshaw and Houhai bars', 'Houhai, Beijing'),
  ev(15, '07:00', '09:00', 'Temple of Heaven morning', 'Temple of Heaven'),
  ev(15, '10:00', '13:30', 'Forbidden City', 'Forbidden City', 'Passports required. Closed most Mondays.'),
  ev(15, '14:30', '15:30', 'Jingshan Park view over the palace', 'Jingshan Park'),
  ev(15, '19:00', '22:00', 'Farewell dinner', 'Beijing'),
  ev(16, '09:00', '11:00', 'Head to Beijing Capital (PEK) for flights home', 'Beijing Capital Airport'),
];

export function seedState() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settings: {
      tripName: 'Japan + China',
      startDate: '2027-10-15',
      datesTentative: true,
      route: [
        { city: 'Tokyo', country: 'Japan', nights: 4 },
        { city: 'Hakone', country: 'Japan', nights: 1 },
        { city: 'Kyoto', country: 'Japan', nights: 3 },
        { city: 'Osaka', country: 'Japan', nights: 2 },
        { city: 'Shanghai', country: 'China', nights: 2 },
        { city: 'Beijing', country: 'China', nights: 3 },
      ],
    },
    crew: [],
    deadlines,
    stops,
    events,
    flights: [],
    notes: [
      { id: id('nt'), text: 'This is our one place for the trip. Pick your name at the top, vote on stops, and tick off your own checklist on the Crew page. If it\'s decided, it goes here, not in the group chat.', pinned: true, createdBy: 'Planner' },
    ],
  };
}
