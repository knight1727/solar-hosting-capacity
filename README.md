# Solar hosting capacity

Finds how much rooftop solar a distribution feeder can take before voltage or line limits are crossed.

**This is a simulation study on the published Baran and Wu 33-bus test feeder.** No real feeder data is used, and line ratings are assumed.

![Tool](report/figures/tool.png)

## Features

- Load flow checked against published 33-bus results
- 500 random solar layouts per control method
- Fixed power factor and IEEE 1547 volt-var inverter control
- Interactive feeder: add solar, see the voltage

## Results

| Inverter control | Solar that fits in 95% of layouts |
|---|---|
| None | 1.35 MW |
| Volt-var | 1.66 MW |
| Power factor 0.95 | 1.85 MW |

Method and limits: [report](report/report.pdf).

## Run it

Needs Node.js 22 or newer. There are no packages to install.

```
npm start              # http://127.0.0.1:4320
npm test
npm run experiments    # repeats the study
```

Developed with AI assistance (Claude).
