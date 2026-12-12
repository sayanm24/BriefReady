import type { AnalyzeResult } from '../../shared/types';
import bakery from './bakery-website.json';
import clinic from './clinic-booking.json';
import event from './event-site.json';
import kirana from './kirana-app.json';
import streetwear from './streetwear-site.json';
import gst from './gst-reminder-tool.json';
import coaching from './coaching-lms.json';
import qrMenu from './qr-menu.json';
import property from './property-listing.json';
import ngo from './ngo-donation.json';

export interface Example {
  id: string;
  label: string;
  description: string;
  text: string;
  result: AnalyzeResult;
}

export const EXAMPLES: Example[] = [
  bakery,
  clinic,
  event,
  kirana,
  streetwear,
  gst,
  coaching,
  qrMenu,
  property,
  ngo,
] as Example[];
