# Hear Your Receptionist (unofficial Broccoli demo)

Three pages, all static. No build step and no API keys.

| Page | What it is |
|---|---|
| `/` | Paste a home-service company's website, then call its AI receptionist in your browser |
| `/report/` | UK & Dubai customer analysis, with sources |
| `/weather/` | Weather-triggered Outbound prototype |

## How the receptionist works
1. The website is read through the free [r.jina.ai](https://r.jina.ai) reader, which returns any page as text.
2. Rules in `receptionist.js` pull out the name, phone, trades, services, service area, hours, plans and proof points.
3. A scripted receptionist runs in the browser. It speaks using the Web Speech API and listens through the mic in Chrome, Edge or Safari, or you can type.

The sample businesses in `samples.js` are fictional.

## Run locally
`python3 -m http.server 8000`, then open http://localhost:8000

Unofficial. Not affiliated with Broccoli.
