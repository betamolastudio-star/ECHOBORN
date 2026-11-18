// Ad-hoc debugging of a single fusion in the profiling scenario: node tools/debug-echo.ts anchor ember
import { profileFusion } from '../src/sim/echo/profile.ts';
import type { EchoId } from '../src/sim/echo/types.ts';

const [c, i] = process.argv.slice(2) as [EchoId, EchoId];
console.log(JSON.stringify(profileFusion(c, i ?? null), null, 1));
