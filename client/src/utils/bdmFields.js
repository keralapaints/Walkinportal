/** Fields of the two BDM reports – used by the BDM form, the views and the admin page */

export const MORNING_NUM = [
  { key: 'totalSitesPlanned', label: 'Total sites planned' },
  { key: 'newSitesPlanned', label: 'New sites planning' },
  { key: 'buildersArchitectsPlanned', label: 'Builders / architects visit plan' },
  { key: 'dealersPaintersPlanned', label: 'Dealer / painter visits planned' },
  { key: 'quotationFollowups', label: 'Quotation follow-up' },
  { key: 'pendingLeadsFollowup', label: 'Pending leads follow-up' },
  { key: 'expectedSalesValue', label: 'Expected sales value (₹)', money: true },
];
export const MORNING_TEXT = [
  { key: 'targetCommitment', label: "Today's target & commitment" },
  { key: 'expectedBusiness', label: 'Expected business' },
];

export const EVENING_NUM = [
  { key: 'totalSitesVisited', label: 'Total sites visited', plan: 'totalSitesPlanned' },
  { key: 'newSitesGenerated', label: 'New sites generated', plan: 'newSitesPlanned' },
  { key: 'buildersArchitectsVisited', label: 'Builders / architects visited', plan: 'buildersArchitectsPlanned' },
  { key: 'dealersPaintersVisited', label: 'Dealers / painters visited', plan: 'dealersPaintersPlanned' },
  { key: 'quotationsGiven', label: 'Quotations given' },
  { key: 'quotationsFollowedUp', label: 'Quotations followed up', plan: 'quotationFollowups' },
  { key: 'ordersConfirmed', label: 'Orders confirmed' },
  { key: 'invoicesGenerated', label: 'Invoices generated' },
  { key: 'totalBusinessGenerated', label: 'Total business generated (₹)', money: true, plan: 'expectedSalesValue' },
  { key: 'pendingLeads', label: 'Pending leads' },
];
export const EVENING_TEXT = [
  { key: 'tomorrowPlan', label: "Tomorrow's plan" },
  { key: 'challenges', label: 'Challenges / support required' },
];

/** Committed (morning) vs achieved (evening) */
export const COMPARE = [
  { label: 'Total sites', plan: 'totalSitesPlanned', actual: 'totalSitesVisited' },
  { label: 'New sites', plan: 'newSitesPlanned', actual: 'newSitesGenerated' },
  { label: 'Builders / architects', plan: 'buildersArchitectsPlanned', actual: 'buildersArchitectsVisited' },
  { label: 'Dealers / painters', plan: 'dealersPaintersPlanned', actual: 'dealersPaintersVisited' },
  { label: 'Quotation follow-ups', plan: 'quotationFollowups', actual: 'quotationsFollowedUp' },
  { label: 'Quotations given', actual: 'quotationsGiven' },
  { label: 'Orders confirmed', actual: 'ordersConfirmed' },
  { label: 'Invoices generated', actual: 'invoicesGenerated' },
  { label: 'Pending leads', plan: 'pendingLeadsFollowup', actual: 'pendingLeads', noPct: true, hint: 'follow-up planned → still pending' },
  { label: 'Sales / business', plan: 'expectedSalesValue', actual: 'totalBusinessGenerated', money: true },
];

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);

/** Roles that fill the Morning commitment + Evening report */
export const FIELD_ROLES = ['bdm', 'asm'];
export const ROLE_LABEL = { bdm: 'BDM', asm: 'ASM' };
export const isFieldRole = (role) => FIELD_ROLES.includes(role);