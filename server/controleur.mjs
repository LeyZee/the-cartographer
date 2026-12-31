// controleur.mjs - checks one state of a large map in its own thread, so that the map keeps answering meanwhile.
import { parentPort, workerData as d } from "node:worker_threads";
import { Carte, Cases, controles } from "../app/noyau.js";
if (d.carte?.lacs) for (const l of d.carte.lacs) l.s = new Cases(l.s.w, l.s); // what a thread receives has lost its class : the hexes of a lake could not be asked any more
parentPort.postMessage(controles(Object.assign(Object.create(Carte.prototype), d.carte)));
