'use strict';
/* Sample websites (fictional businesses) so the demo works even offline.
   They go through the same extractor as a real website. */
window.SAMPLES = [
  {
    id: 'smith', label: 'Smith Plumbing · Phoenix',
    text: `Title: Smith Plumbing & Drain | 24/7 Emergency Plumber in Phoenix, AZ
Markdown Content:
# Phoenix's Trusted Plumber Since 1998
Family owned and operated. Licensed, bonded & insured. Call (602) 555-0148.
## 24/7 Emergency Plumbing
Burst pipe at 2am? Our plumbers are available 24 hours a day, 7 days a week.
## Our Services
- Drain cleaning and hydro jetting
- Water heater repair & replacement (tank and tankless)
- Leak detection and slab leak repair
- Sewer line repair
- Repiping
- Water softeners and filtration
- Toilets, faucets and garbage disposals
## Service Area
Proudly serving Phoenix, Scottsdale, Tempe, Mesa, Chandler, Gilbert and Glendale.
Rated 4.9 stars from 2,300+ reviews. Free estimates on replacements. Financing available.
Join our Smith Comfort Club maintenance plan for priority service.
Call (602) 555-0148`,
  },
  {
    id: 'polar', label: 'Polar Air · Dallas',
    text: `Title: Polar Air Heating & Cooling - AC Repair Dallas TX
Markdown Content:
# Stay Cool, Dallas
Polar Air Heating & Cooling has kept North Texas comfortable for 22 years.
Phone: (214) 555-0193
## What we do
AC repair, AC installation and replacement, furnace repair, heat pumps, duct cleaning, indoor air quality and thermostats.
## Hours
Mon - Fri 7am - 7pm, Sat 8am - 4pm. Emergency AC repair available.
## Areas we serve
Dallas, TX · Plano, TX · Richardson, TX · Garland, TX · Irving, TX
Ask about our Polar Protection Plan maintenance agreement: two tune-ups a year and no overtime charges.
4.8 stars · 1,140 reviews · Financing available`,
  },
  {
    id: 'thames', label: 'Thames Boilers · London',
    text: `Title: Thames Boiler & Plumbing | Boiler Repair London
Markdown Content:
# Boiler broken? We'll be there today.
Gas Safe registered engineers covering London. Call 020 7946 0321.
## Services
Boiler repair, boiler servicing, new boiler installation, central heating and radiators, power flushing, leak repair, landlord gas safety certificates (CP12).
## Coverage
Camden, Islington, Hackney, Westminster, Lambeth, Southwark and Wandsworth.
## Opening hours
Monday to Saturday 8am - 8pm. 24 hour emergency callout for no heating or no hot water.
Boiler cover plans from £14 a month. Rated 4.9 on Trustpilot from 870 reviews.`,
  },
  {
    id: 'oasis', label: 'Oasis AC · Dubai',
    text: `Title: Oasis AC Maintenance Dubai | AC Repair & AMC
Markdown Content:
# AC not cooling? Same-day technicians across Dubai.
Call 04 555 0172 or WhatsApp +971 50 555 0172.
## Services
AC repair, AC servicing and gas top-up, AC duct cleaning, chiller and FCU maintenance, plumbing, electrical work and handyman services.
## Annual maintenance contracts
AMC packages for villas and apartments with quarterly AC servicing.
## Areas
Dubai Marina, JLT, Downtown Dubai, Business Bay, Jumeirah, Al Barsha, Arabian Ranches, Mirdif and Dubai Hills.
Open 7 days, 8am - 10pm. 24/7 emergency AC repair in summer.`,
  },
];
