// Entry point: the character sheets have to be decoded before the first rig is built.
import { loadPuppets } from './render/puppets3d';

void loadPuppets().catch(() => undefined).then(() => import('./main'));
