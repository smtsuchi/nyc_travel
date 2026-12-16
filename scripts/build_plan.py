import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# kinds: train hotel market tree landmark food ferry lights park view rest
H = (40.74663, -73.98901)
def S(day, name, lat, lng, dur, kind, sub='', tip='', fixed='', mode='auto'):
    return dict(day=day, name=name, lat=lat, lng=lng, dur=dur, kind=kind, sub=sub, tip=tip, fixed=fixed, mode=mode)

D1 = [
    S(0, 'Arrive at Penn Station', 40.75060, -73.99650, 15, 'train', 'Train from Philly lands 6:40am', 'Exit through Moynihan Train Hall on 8th Ave, the prettier way out', '06:40'),
    S(0, 'Virgin Hotels New York City', *H, 20, 'hotel', 'Drop the bags, 1227 Broadway', 'Check-in is later, so ask the front desk to hold luggage'),
    S(0, 'Flatiron Building at sunrise', 40.74110, -73.98970, 25, 'landmark', 'Madison Square Park, 23rd & 5th', 'Sunrise is about 7:17am; the plaza is empty this early'),
    S(0, 'Coffee + breakfast in NoMad', 40.74470, -73.98800, 40, 'food', 'Pick a spot on Broadway near the hotel', 'Swap in a real place with Add stop'),
    S(0, "Macy's Herald Square windows", 40.75060, -73.98830, 25, 'tree', '34th St windows: the Blue Hippo story', 'Windows are visible from the sidewalk any time; early means no crowds'),
    S(0, 'NY Public Library lions', 40.75320, -73.98220, 10, 'landmark', 'Patience & Fortitude on Fifth Avenue', 'The lions wear holiday wreaths'),
    S(0, 'Bryant Park Winter Village', 40.75360, -73.98340, 90, 'market', 'Holiday Shops + free-admission rink', 'Shops open 10am on weekends; skating is free, rental skates cost extra', '10:00'),
    S(0, 'Grand Central Holiday Fair', 40.75270, -73.97720, 75, 'market', 'Vanderbilt Hall, indoor and heated', 'Christmas-week hours: 10am to 8pm. Lunch downstairs in the Dining Concourse'),
    S(0, 'Hotel check-in + nap', *H, 120, 'rest', 'You have been up since 4am', 'Recharge before the lights tour'),
    S(0, "St. Patrick's Cathedral", 40.75850, -73.97600, 15, 'landmark', 'Fifth Avenue at 50th', 'Free to go inside', '15:50'),
    S(0, 'Rockefeller Center Christmas Tree', 40.75870, -73.97870, 35, 'tree', 'Lit daily 5am to midnight', 'Sunset is around 4:32pm, so you catch it lighting up against blue hour'),
    S(0, 'Saks Fifth Avenue light show', 40.75800, -73.97740, 20, 'lights', 'Every 10 minutes from 5pm', 'Watch from the Channel Gardens steps across Fifth', '17:00'),
    S(0, 'Radio City Music Hall', 40.76000, -73.98000, 20, 'landmark', 'The marquee + Sixth Avenue decorations', 'Grab the photo from across 6th Avenue'),
    S(0, 'Times Square', 40.75900, -73.98510, 30, 'lights', 'The red steps at Duffy Square', 'Hold your phone tight; it is packed in Christmas week'),
    S(0, "Dinner in Hell's Kitchen", 40.76050, -73.99080, 75, 'food', "9th Avenue's restaurant row", 'Book ahead for a Sunday in Christmas week'),
    S(0, 'Back to the hotel', *H, 0, 'hotel', 'Night 1', ''),
]
D2 = [
    S(1, 'Virgin Hotels New York City', *H, 0, 'hotel', 'Head downtown', '', '09:15'),
    S(1, 'Whitehall Ferry Terminal', 40.70130, -74.01300, 5, 'ferry', 'Staten Island Ferry, free', 'Midday boats leave on the hour and half hour. Sit on the right side going out for the Statue of Liberty'),
    S(1, 'St. George Terminal', 40.64370, -74.07360, 5, 'ferry', 'Everyone gets off, then re-boards', 'Walk straight back around to the departure hall'),
    S(1, 'Charging Bull + Wall Street', 40.70560, -74.01340, 35, 'landmark', 'Bowling Green, then the Stock Exchange', 'The NYSE puts up its own Christmas tree on Broad St'),
    S(1, '9/11 Memorial + Oculus', 40.71150, -74.01250, 50, 'landmark', 'Reflecting pools and the white Oculus hall', 'The memorial plaza is free'),
    S(1, 'Lunch near Fulton St', 40.71000, -74.00780, 60, 'food', 'Financial District', 'Swap in a real place with Add stop'),
    S(1, 'Brooklyn Bridge (Manhattan side)', 40.71170, -74.00450, 5, 'view', 'Walkway starts by City Hall', 'About 30 to 40 minutes across with photo stops'),
    S(1, 'Brooklyn Bridge (Brooklyn side)', 40.70060, -73.99000, 5, 'view', 'Down the ramp into DUMBO', '', '', 'walk'),
    S(1, 'DUMBO: Washington Street', 40.70330, -73.98940, 60, 'view', 'Manhattan Bridge framed by brick', "Then Jane's Carousel on the water at sunset (~4:32pm)", '15:45'),
    S(1, 'Union Square Holiday Market', 40.73590, -73.99060, 75, 'market', '~200 vendors, open till 8pm', 'Sunday to Wednesday hours: 11am to 8pm'),
    S(1, 'Dinner near Union Square', 40.73700, -73.98900, 60, 'food', 'Flatiron / Union Sq', 'Swap in a real place with Add stop'),
    S(1, 'Dyker Heights Christmas Lights', 40.62030, -74.01180, 90, 'lights', '83rd to 86th St, 11th to 13th Ave', 'About an hour each way by subway. Lights stay on until about 10pm on weeknights'),
    S(1, 'Back to the hotel', *H, 0, 'hotel', 'Late night, long ride: grab a seat', ''),
]
D3 = [
    S(2, 'Virgin Hotels New York City', *H, 15, 'hotel', 'Check out, leave bags at the desk', '', '09:00'),
    S(2, 'The Pond + Gapstow Bridge', 40.76630, -73.97400, 30, 'park', 'Central Park, southeast corner', 'The classic skyline-over-the-bridge shot'),
    S(2, 'Wollman Rink', 40.76780, -73.97450, 30, 'park', 'Skating under the skyline', 'Paid admission; watch from the terrace if you skip skating'),
    S(2, 'Columbus Circle Holiday Market', 40.76800, -73.98100, 60, 'market', 'At the Central Park entrance', 'Mon to Thu hours: 11am to 7pm', '11:00'),
    S(2, 'Lunch at Columbus Circle', 40.76850, -73.98260, 60, 'food', 'Food hall under the Deutsche Bank Center', 'Swap in a real place with Add stop'),
    S(2, 'Hudson Yards + the Vessel', 40.75380, -74.00220, 40, 'landmark', 'Holiday lights in the plaza', 'The 7 train runs straight here'),
    S(2, 'Walk the High Line', 40.74800, -74.00480, 45, 'park', 'Elevated park, heading south', 'Enter at 34th St, exit at 16th St'),
    S(2, 'Chelsea Market', 40.74240, -74.00610, 75, 'food', 'Early dinner + snacks', 'Last proper meal before the train'),
    S(2, 'Empire State Building at dusk', 40.74844, -73.98566, 75, 'view', '86th-floor open-air deck', 'Book a timed ticket ahead'),
    S(2, 'Grab bags at the hotel', *H, 15, 'hotel', '', ''),
    S(2, 'Train home from Penn Station', 40.75060, -73.99650, 0, 'train', 'Departs 8:30pm, Philly 9:55pm', 'Be in Moynihan Train Hall by 8:00pm to watch for the track', '20:30', 'walk'),
]
plan = []
for d in (D1, D2, D3):
    for i, s in enumerate(d):
        s['order'] = i; s['id'] = 'd%d-%02d' % (s['day'] + 1, i + 1); plan.append(s)
ideas = [
    dict(name='Radio City Christmas Spectacular', lat=40.76000, lng=-73.97990, kind='lights', sub='The Rockettes, ticketed', dur=100),
    dict(name='Summit One Vanderbilt', lat=40.75310, lng=-73.97880, kind='view', sub='Mirrored observation deck', dur=75),
    dict(name='Top of the Rock', lat=40.75910, lng=-73.97930, kind='view', sub='Looks down on the tree', dur=60),
    dict(name='Washington Square Park arch tree', lat=40.73080, lng=-73.99740, kind='tree', sub='Tree under the arch', dur=25),
    dict(name='Little Island', lat=40.74200, lng=-74.01030, kind='park', sub='Pier park on the Hudson', dur=30),
    dict(name="Katz's Delicatessen", lat=40.72230, lng=-73.98740, kind='food', sub='Pastrami on rye, Lower East Side', dur=60),
    dict(name="Joe's Pizza (Carmine St)", lat=40.73060, lng=-74.00220, kind='food', sub='Classic NY slice', dur=25),
    dict(name='Levain Bakery (74th St)', lat=40.77980, lng=-73.98030, kind='food', sub='Giant cookies', dur=20),
    dict(name='Russ & Daughters', lat=40.72250, lng=-73.98820, kind='food', sub='Bagels and lox', dur=40),
    dict(name='Grand Central Oyster Bar', lat=40.75240, lng=-73.97720, kind='food', sub='Under the tiled vaults', dur=60),
    dict(name='Fifth Avenue windows walk', lat=40.76240, lng=-73.97370, kind='tree', sub='Bergdorf Goodman and the Plaza', dur=40),
    dict(name='The Plaza Hotel', lat=40.76450, lng=-73.97440, kind='landmark', sub='Grand Army Plaza', dur=20),
    dict(name='Brooklyn Bridge Park pier views', lat=40.70210, lng=-73.99650, kind='view', sub='Skyline from Pier 1', dur=30),
    dict(name='Statue of Liberty (from Battery Park)', lat=40.70330, lng=-74.01700, kind='view', sub='Free harbour view', dur=20),
]
json.dump({'stops': plan, 'ideas': ideas}, open(os.path.join(ROOT, 'public', 'data', 'plan.json'), 'w'), indent=0)
print(len(plan))
