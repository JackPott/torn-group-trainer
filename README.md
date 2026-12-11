# Group Attack Trainer

Practise a three-person group attack from [Torn](https://www.torn.com) on one page. You play the Main Attacker and two assistants against a single defender, to get a feel for the Distraction mechanic and the order things should happen in.

Unofficial. The numbers approximate Torn's combat; they are not exact.

**[Link to the trainer](https://torn-group-trainer.vercel.app/)**

## The sequence to practise

1. Main throws the Flash Grenade.
2. Each assistant throws their temp once their distraction counter is above 0.
3. Main attacks. The assistants keep attacking between Main's strikes to hold Main's counter up.

Done right this wins about 83% of the time. The debrief after each fight says what went wrong.

## Running it

Needs Node 24 (`nvm use`).

```
npm install
npm run dev        # http://localhost:3000
npm run simulate   # win rates for scripted sequences
```

Desktop only. Stats and life can be changed under Settings, or in `lib/config.ts`.
