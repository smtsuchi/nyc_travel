import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# kinds: train hotel market tree landmark food ferry lights park view rest
H = (40.74663, -73.98901)
def S(day, name, lat, lng, dur, kind, sub='', tip='', fixed='', mode='auto'):
    return dict(day=day, name=name, lat=lat, lng=lng, dur=dur, kind=kind, sub=sub, tip=tip, fixed=fixed, mode=mode)

D1 = [
    S(0, 'Arrive at Penn Station', 40.75060, -73.99650, 10, 'train', 'Train from Philly lands 6:40am', 'Exit through Moynihan Train Hall on 8th Ave, the prettier way out', '06:40'),
    S(0, 'Virgin Hotels New York City', *H, 15, 'hotel', 'Drop the bags, 1227 Broadway', 'Check-in is later, so ask the front desk to hold luggage'),
    S(0, 'Brooklyn Bridge (Manhattan side)', 40.71170, -74.00450, 5, 'view', 'R train from 28 St to City Hall', 'Just after sunrise (about 7:17am) the walkway is nearly empty', '', 'transit'),
    S(0, 'Brooklyn Bridge (Brooklyn side)', 40.70060, -73.99000, 0, 'view', 'About 30 minutes across with photo stops', '', '', 'walk'),
    S(0, 'DUMBO: Washington Street', 40.70330, -73.98940, 10, 'view', 'The Manhattan Bridge framed by brick', 'Stand on Washington St at Water St for the classic shot'),
    S(0, "Pier 1 + Jane's Carousel", 40.70450, -73.99340, 10, 'view', 'Brooklyn Bridge Park on the water', 'The carousel sits in a glass box right under the bridge'),
    S(0, 'Coffee + breakfast in DUMBO', 40.70260, -73.98870, 25, 'food', 'Front and Water Streets', 'Swap in a real place with Add stop'),
    S(0, 'Brooklyn Heights Promenade', 40.69580, -73.99780, 15, 'view', 'Harbor and lower Manhattan skyline', 'Enter at the end of Montague St'),
    S(0, 'Bryant Park Winter Village', 40.75360, -73.98340, 20, 'market', 'F train from York St to 42 St-Bryant Park', 'Shops open 10am on weekends; skating is free, rental skates cost extra', '', 'transit'),
    S(0, 'NY Public Library lions', 40.75320, -73.98220, 10, 'landmark', 'Patience & Fortitude on Fifth Avenue', 'The lions wear holiday wreaths'),
    S(0, 'Grand Central', 40.75270, -73.97720, 35, 'market', 'Main hall, Whispering Gallery and the Holiday Fair', 'The Whispering Gallery is the tiled arch outside the Oyster Bar: stand in opposite corners and whisper'),
    S(0, 'Chrysler Building view', 40.75130, -73.97560, 10, 'landmark', '42nd St and Lexington Ave', 'Look up from the southwest corner'),
    S(0, 'Gantry Plaza State Park', 40.74560, -73.95870, 30, 'view', '7 train to Long Island City', 'The whole Midtown skyline across the river, plus the Pepsi-Cola sign', '', 'transit'),
    S(0, 'Lunch in Long Island City', 40.74400, -73.95320, 45, 'food', 'Vernon Boulevard', 'Swap in a real place with Add stop'),
    S(0, 'Hotel check-in + rest', *H, 30, 'rest', 'Optional; you have been up since 4am', 'Recharge before the lights tour'),
    S(0, "Macy's Herald Square windows", 40.75060, -73.98830, 30, 'tree', '34th St windows', 'Windows are visible from the sidewalk any time', '15:20'),
    S(0, "St. Patrick's Cathedral", 40.75850, -73.97600, 15, 'landmark', 'Fifth Avenue at 50th', 'Free to go inside', '16:15'),
    S(0, 'Rockefeller Center Christmas Tree', 40.75870, -73.97870, 20, 'tree', 'As it gets dark', 'Sunset is around 4:32pm, so you catch it against blue hour'),
    S(0, 'Saks Fifth Avenue light show', 40.75800, -73.97740, 15, 'lights', 'Every 10 minutes from 5pm', 'Watch from the Channel Gardens steps across Fifth', '17:00'),
    S(0, 'Bergdorf Goodman windows', 40.76330, -73.97330, 15, 'tree', 'Walk up Fifth Avenue', 'The most elaborate windows in the city', '', 'walk'),
    S(0, 'The Plaza Hotel', 40.76450, -73.97440, 5, 'landmark', 'Grand Army Plaza', ''),
    S(0, 'Radio City Music Hall', 40.76000, -73.98000, 15, 'landmark', 'The marquee + Sixth Avenue decorations', 'The giant ornaments are on Sixth Ave between 49th and 52nd'),
    S(0, 'Times Square', 40.75900, -73.98510, 30, 'lights', 'The red steps at Duffy Square', 'Hold your phone tight; it is packed in Christmas week'),
    S(0, "Dinner in Hell's Kitchen", 40.76050, -73.99080, 75, 'food', "9th Avenue's restaurant row", 'Book ahead for a Sunday in Christmas week'),
    S(0, 'Back to the hotel', *H, 0, 'hotel', 'Night 1', ''),
]
D2 = [
    S(1, 'Virgin Hotels New York City', *H, 0, 'hotel', 'N/R/W from 28 St to Lexington Av/59 St', '', '06:50'),
    S(1, 'Roosevelt Island Tram', 40.76120, -73.96420, 10, 'view', '2nd Ave and 60th St, at sunrise', 'Pay with OMNY or a MetroCard like the subway; sit on the river side', '', 'transit'),
    S(1, 'Roosevelt Island', 40.75730, -73.95420, 10, 'view', 'NYC Ferry landing by the tram', 'The map routes this by subway: the tram and NYC Ferry are not in its schedule', '', 'transit'),
    S(1, 'Wall St / Pier 11', 40.70330, -74.00570, 0, 'ferry', 'NYC Ferry under the bridges, about 35 min', 'The map routes this by subway: the NYC Ferry is not in its schedule', '', 'transit'),
    S(1, 'Whitehall Ferry Terminal', 40.70130, -74.01300, 5, 'ferry', 'Staten Island Ferry, free', 'Stand on the right side going out for the Statue of Liberty', '', 'walk'),
    S(1, 'St. George Terminal', 40.64370, -74.07360, 5, 'ferry', 'Everyone gets off, then re-boards', 'Walk straight back around to the departure hall'),
    S(1, 'Charging Bull + Stock Exchange tree', 40.70560, -74.01340, 20, 'tree', 'Bowling Green, then Broad St', 'The NYSE puts up its own Christmas tree on Broad St'),
    S(1, 'Trinity Church', 40.70810, -74.01200, 5, 'landmark', 'Broadway at Wall St', ''),
    S(1, '9/11 Memorial + Oculus', 40.71150, -74.01250, 30, 'landmark', 'Reflecting pools and the white Oculus hall', 'The memorial plaza is free'),
    S(1, 'Lunch in Chinatown', 40.71570, -73.99800, 45, 'food', 'Mott St', 'Swap in a real place with Add stop'),
    S(1, 'Little Italy', 40.71930, -73.99730, 10, 'food', 'Mulberry St', ''),
    S(1, 'SoHo', 40.72430, -73.99790, 10, 'landmark', 'Prince St and Broadway', ''),
    S(1, 'Washington Square arch tree', 40.73080, -73.99740, 10, 'tree', 'The tree under the arch', ''),
    S(1, 'Union Square Holiday Market', 40.73590, -73.99060, 30, 'market', '~200 vendors', 'Sunday to Wednesday hours: 11am to 8pm'),
    S(1, 'Chelsea Market', 40.74240, -74.00610, 25, 'food', 'Snacks and the indoor market', ''),
    S(1, 'High Line + Hudson Yards', 40.75380, -74.00220, 15, 'park', 'Up the High Line to the Vessel', 'Join the High Line at the 16th St stairs and walk north to 34th St', '', 'walk'),
    S(1, 'Summit One Vanderbilt', 40.75310, -73.97880, 75, 'view', '7 train to Grand Central, at sunset', 'Sunset is around 4:32pm; book a timed ticket ahead', '', 'transit'),
    S(1, 'Dyker Heights Christmas Lights', 40.62030, -74.01180, 60, 'lights', '83rd to 86th St, 11th to 13th Ave', 'About an hour each way by subway. Lights stay on until about 10pm on weeknights', '', 'transit'),
    S(1, 'Dinner in Bay Ridge', 40.62820, -74.02900, 75, 'food', '3rd Avenue', 'Swap in a real place with Add stop'),
    S(1, 'Back to the hotel', *H, 0, 'hotel', 'R train straight back to 28 St', '', '', 'transit'),
]
D3 = [
    S(2, 'Virgin Hotels New York City', *H, 15, 'hotel', 'Check out, leave bags at the desk', '', '07:00'),
    S(2, 'The Plaza Hotel', 40.76450, -73.97440, 5, 'landmark', 'N/R/W from 28 St to 5 Av/59 St', '', '', 'transit'),
    S(2, 'The Pond + Gapstow Bridge', 40.76630, -73.97400, 10, 'park', 'Central Park at dawn', 'The classic skyline-over-the-bridge shot'),
    S(2, 'Wollman Rink', 40.76780, -73.97450, 5, 'park', 'Skating under the skyline', ''),
    S(2, 'The Mall', 40.77120, -73.97210, 10, 'park', 'The elm-lined promenade', ''),
    S(2, 'Bethesda Terrace', 40.77400, -73.97080, 10, 'park', 'The fountain and the arcade tiles', ''),
    S(2, 'Bow Bridge', 40.77590, -73.97180, 5, 'park', 'Over the Lake', ''),
    S(2, 'Holiday Train Show, Botanical Garden', 40.86330, -73.88010, 75, 'tree', '6 train to 125 St, then Metro-North to Botanical Garden', 'The map routes this by subway: Metro-North is not in its schedule. Book a timed ticket', '10:00', 'transit'),
    S(2, 'Arthur Avenue', 40.85520, -73.88830, 60, 'food', "The Bronx's Little Italy: lunch, bakeries, markets", 'The Arthur Avenue Retail Market is the indoor one'),
    S(2, 'Columbus Circle Holiday Market', 40.76800, -73.98100, 40, 'market', 'Metro-North from Fordham back to Manhattan', 'The map routes this by subway: Metro-North is not in its schedule', '', 'transit'),
    S(2, 'Strawberry Fields', 40.77580, -73.97500, 15, 'park', 'Free time: or more Central Park', 'The Imagine mosaic'),
    S(2, 'Levain Bakery (74th St)', 40.77980, -73.98030, 20, 'food', 'Upper West Side walk, for the cookies', ''),
    S(2, 'Empire State Building at sunset', 40.74844, -73.98566, 80, 'view', 'Into dusk from the 86th floor', 'Book a timed ticket ahead', '16:00'),
    S(2, 'Dinner in Koreatown', 40.74760, -73.98680, 75, 'food', '32nd Street', 'Swap in a real place with Add stop'),
    S(2, 'Pick up bags at the hotel', *H, 15, 'hotel', '', '', '19:00'),
    S(2, 'Train home from Moynihan Train Hall', 40.75240, -73.99780, 60, 'train', 'Departs 8:30pm', 'Be in the hall by about 7:30 to watch for the track', '19:30', 'walk'),
]
plan = []
for d in (D1, D2, D3):
    for i, s in enumerate(d):
        s['order'] = i; s['id'] = 'd%d-%02d' % (s['day'] + 1, i + 1); plan.append(s)
ideas = [
    dict(name='Radio City Christmas Spectacular', lat=40.76000, lng=-73.97990, kind='lights', sub='The Rockettes, ticketed', dur=100),
    dict(name='Top of the Rock', lat=40.75910, lng=-73.97930, kind='view', sub='Looks down on the tree', dur=60),
    dict(name='Little Island', lat=40.74200, lng=-74.01030, kind='park', sub='Pier park on the Hudson', dur=30),
    dict(name="Katz's Delicatessen", lat=40.72230, lng=-73.98740, kind='food', sub='Pastrami on rye, Lower East Side', dur=60),
    dict(name="Joe's Pizza (Carmine St)", lat=40.73060, lng=-74.00220, kind='food', sub='Classic NY slice', dur=25),
    dict(name='Russ & Daughters', lat=40.72250, lng=-73.98820, kind='food', sub='Bagels and lox', dur=40),
    dict(name='Grand Central Oyster Bar', lat=40.75240, lng=-73.97720, kind='food', sub='Under the tiled vaults', dur=60),
    dict(name='Statue of Liberty (from Battery Park)', lat=40.70330, lng=-74.01700, kind='view', sub='Free harbour view', dur=20),
]
json.dump({'stops': plan, 'ideas': ideas}, open(os.path.join(ROOT, 'public', 'data', 'plan.json'), 'w'), indent=0)
print(len(plan))
