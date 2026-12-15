import { getSql } from "@/lib/db";

type Step = { action: string; expected: string };
type CaseDef = { ref: string; title: string; body: string; steps: Step[] };
type PlanDef = { ref: string; title: string; body: string; cases: CaseDef[] };

const SUITE: PlanDef[] = [
  {
    ref: "LH-MOD-AUTH",
    title: "Authentication & RBAC",
    body: "Test ID range TC_AUTH_001 - 005. Login, role-based access control, and session handling.",
    cases: [
      {
        ref: "TC_AUTH_001",
        title: "TC_AUTH_001 Valid login across user roles",
        body: "Pre-condition: active accounts exist for Clinic, Technician, QC, and Lab Admin.",
        steps: [
          { action: "Navigate to the portal login page.", expected: "The login page opens." },
          { action: "Enter valid credentials for a specific role (for example, Dentist).", expected: "The credentials are accepted." },
          { action: "Click Login.", expected: "The user is redirected to the role-specific dashboard, such as the Clinic Dashboard with the active case list." },
        ],
      },
      {
        ref: "TC_AUTH_002",
        title: "TC_AUTH_002 Role-based access restrictions",
        body: "A clinic user must not reach lab admin settings.",
        steps: [
          { action: "Log in as a Clinic user.", expected: "The clinic dashboard opens." },
          { action: "Try to open the admin route /admin/settings.", expected: "Access is denied with a 403, or the user is sent to a restricted-access notice." },
        ],
      },
    ],
  },
  {
    ref: "LH-MOD-CLN",
    title: "Clinic / Doctor Portal (Case Creation)",
    body: "Test ID range TC_CLN_001 - 006. New Rx form, STL and DICOM uploads, and preferences.",
    cases: [
      {
        ref: "TC_CLN_001",
        title: "TC_CLN_001 Create new Rx / prescription form",
        body: "Required fields must validate before file attachments.",
        steps: [
          { action: "Click New Case / Submit Rx on the Clinic Dashboard.", expected: "The prescription form opens." },
          { action: "Select Patient Name, Clinic Location, and Doctor.", expected: "Those selections stay on the form." },
          { action: "Select restoration type (Crown - Zirconia, Shade A2).", expected: "The restoration and shade are stored." },
          { action: "Set the requested due date.", expected: "Required fields validate and the form can move on to file attachments." },
        ],
      },
      {
        ref: "TC_CLN_002",
        title: "TC_CLN_002 Intraoral scan and file upload (STL / DICOM)",
        body: "Upper arch, lower arch, and bite scans.",
        steps: [
          { action: "Drag and drop the upper arch, lower arch, and bite STL files into the upload zone.", expected: "The files are accepted and a progress bar shows the upload." },
          { action: "Click Submit Case.", expected: "The files finish uploading with checksum verification, and a case-creation confirmation is shown." },
        ],
      },
    ],
  },
  {
    ref: "LH-MOD-ADM",
    title: "Lab Admin & Order Management",
    body: "Test ID range TC_ADM_001 - 005. Case intake, triage, technician assignment, and scheduling.",
    cases: [
      {
        ref: "TC_ADM_001",
        title: "TC_ADM_001 Case intake and verification",
        body: "Lab admin reviews a newly submitted case.",
        steps: [
          { action: "Log in as Lab Admin.", expected: "The lab admin workspace opens." },
          { action: "Open the newly submitted case from the Inbox queue.", expected: "The case and its files are visible." },
          { action: "Verify the attached 3D files in the integrated Web Viewer.", expected: "The viewer loads the scans." },
          { action: "Click Approve Case and assign it to a production department.", expected: "Status changes from Submitted to In Production - Design." },
        ],
      },
      {
        ref: "TC_ADM_002",
        title: "TC_ADM_002 Technician assignment and scheduling",
        body: "Assign a CAD/CAM technician and set milestone deadlines.",
        steps: [
          { action: "Select an approved case.", expected: "The case detail opens." },
          { action: "Assign a CAD/CAM technician based on workload and specialization.", expected: "The technician is saved on the case." },
          { action: "Set the internal milestone deadlines.", expected: "The technician is notified and the case appears on their active task list." },
        ],
      },
    ],
  },
  {
    ref: "LH-MOD-TECH",
    title: "Technician Workflow & Production",
    body: "Test ID range TC_TECH_001 - 005. CAD/CAM processing and manufacturing status updates.",
    cases: [
      {
        ref: "TC_TECH_001",
        title: "TC_TECH_001 CAD design completion and status update",
        body: "Technician returns the finished design to the portal.",
        steps: [
          { action: "Log in as a Technician.", expected: "The technician task list opens." },
          { action: "Open the assigned case and download the STL files into CAD software.", expected: "The scan files download." },
          { action: "Upload the completed design files back to the portal.", expected: "The design files are stored on the case." },
          { action: "Update the status to Design Complete / Ready for Milling.", expected: "The status updates on both the Admin and Clinic dashboards." },
        ],
      },
    ],
  },
  {
    ref: "LH-MOD-QC",
    title: "Quality Control (QC)",
    body: "Test ID range TC_QC_001 - 003. Inspection checklists and approval or rejection loops.",
    cases: [
      {
        ref: "TC_QC_001",
        title: "TC_QC_001 QC inspection and checklist validation",
        body: "Checklist: margin fit, occlusion, shade match, cleanliness.",
        steps: [
          { action: "Log in as QC Inspector.", expected: "The QC queue opens." },
          { action: "Open a case that is pending inspection.", expected: "The case and the checklist are shown." },
          { action: "Complete the mandatory QC checklist (margin fit, occlusion, shade match, cleanliness).", expected: "Every required check is recorded." },
          { action: "Select Pass and sign off digitally.", expected: "The case moves to Ready for Shipping." },
        ],
      },
      {
        ref: "TC_QC_002",
        title: "TC_QC_002 QC rejection and rework loop",
        body: "A failed check sends the case back to production.",
        steps: [
          { action: "Fail an item during the QC checklist.", expected: "The failed check is recorded." },
          { action: "Enter the rejection reason, for example Margin distortion.", expected: "The reason is saved on the case." },
          { action: "Click Reject to Rework.", expected: "Status returns to In Production with a priority flag, and the production manager is alerted." },
        ],
      },
    ],
  },
  {
    ref: "LH-MOD-SHIP",
    title: "Shipping & Logistics",
    body: "Test ID range TC_SHIP_001 - 003. Dispatch notes, tracking numbers, and delivery confirmation.",
    cases: [
      {
        ref: "TC_SHIP_001",
        title: "TC_SHIP_001 Generate shipping label and dispatch",
        body: "Courier label through the FedEx or UPS integration.",
        steps: [
          { action: "Open a QC-passed case in the Shipping queue.", expected: "The shipping form opens." },
          { action: "Click Generate Courier Label.", expected: "A label and a tracking number are created." },
          { action: "Enter the package weight and mark the case Dispatched.", expected: "The tracking number is stored, and the clinic receives an email or SMS with the tracking notice." },
        ],
      },
    ],
  },
  {
    ref: "LH-MOD-INV",
    title: "Billing, Invoicing & Payments",
    body: "Test ID range TC_INV_001 - 004. Auto-invoice, online payments, and insurance records.",
    cases: [
      {
        ref: "TC_INV_001",
        title: "TC_INV_001 Automated invoice generation",
        body: "Invoice follows the restoration price list and the clinic pricing tier.",
        steps: [
          { action: "Complete and dispatch a case.", expected: "The case is marked dispatched." },
          { action: "Open the Billing module.", expected: "An invoice is generated for the restoration type and the clinic pricing tier." },
        ],
      },
      {
        ref: "TC_INV_002",
        title: "TC_INV_002 Online payment processing",
        body: "Clinic billing pays an open invoice.",
        steps: [
          { action: "Log in as Clinic Manager / Billing.", expected: "The billing view opens." },
          { action: "View unpaid invoices.", expected: "Unpaid invoices are listed." },
          { action: "Pay by credit card through the payment gateway.", expected: "Payment succeeds, the invoice status becomes Paid, and a PDF receipt can be downloaded." },
        ],
      },
    ],
  },
  {
    ref: "LH-MOD-E2E",
    title: "End-to-End Golden Path",
    body: "TC_E2E_001. Full lifecycle from clinic Rx to patient delivery.",
    cases: [
      {
        ref: "TC_E2E_001",
        title: "TC_E2E_001 Complete case lifecycle (happy path)",
        body: "One zirconia crown, from the clinic prescription through delivery and payment. Every milestone should notify the right person and leave an audit timestamp.",
        steps: [
          { action: "Clinic: create a new Rx for a Zirconia Crown and upload the STL files.", expected: "The case is created and the scans are attached." },
          { action: "Admin: review the files, approve the case, and assign a CAD technician.", expected: "Status moves to In Production - Design and the technician is notified." },
          { action: "Technician: download the files, finish the CAD design, upload the results, and update the status.", expected: "The design files are stored and the status is Design Complete / Ready for Milling." },
          { action: "Production: the milling queue picks up the job and it is marked printed or milled.", expected: "The job leaves the mill queue as milled." },
          { action: "QC: complete the checklist and mark the case Passed.", expected: "The case moves to Ready for Shipping." },
          { action: "Shipping: generate a courier label and mark the order shipped.", expected: "A tracking number is stored and the clinic is notified." },
          { action: "Billing: the system generates the invoice and the clinic pays online.", expected: "The invoice is created and marked Paid." },
          { action: "Clinic: receive the delivery, sign in, and mark the case Completed / Delivered.", expected: "Every state change succeeded, notifications fired at each milestone, and the audit log has a timestamp for each one." },
        ],
      },
    ],
  },
];

export async function ensurePortalSuite(spaceId: string) {
  const sql = await getSql();
  const done = await sql<{ id: string }>`select id from work_items where external_ref = 'TC_E2E_001' limit 1`;
  if (done[0]) return;

  const named = await sql<{ id: string }>`
    select id from projects
    where lower(name) = 'linkshub portal' and coalesce(space_id, 'company') = ${spaceId}
    limit 1
  `;
  let projectId = named[0]?.id ?? "";
  if (!projectId) {
    const taken = await sql<{ id: string; code: string }>`select id, code from projects where code in ('LHUB', 'LHP') `;
    const used = new Set(taken.map((row) => row.code));
    const code = used.has("LHUB") ? "LHP" : "LHUB";
    projectId = `proj-${code.toLowerCase()}`;
    await sql`
      insert into projects (id, name, code, description, icon, owner_id, visibility, space_id)
      values (
        ${projectId},
        'LinksHub Portal',
        ${code},
        'Dental lab portal. Clinic, lab, production, QC, shipping, and billing.',
        'layers',
        '',
        'team',
        ${spaceId}
      )
      on conflict (id) do nothing
    `;
  }

  const rootId = await addItem(sql, projectId, "test_plan", "Tests General", overview(), "LH-TESTS-GENERAL");
  for (const plan of SUITE) {
    const planId = await addItem(sql, projectId, "test_plan", plan.title, plan.body, plan.ref);
    await linkParent(sql, rootId, planId);
    for (const row of plan.cases) {
      const caseId = await addItem(sql, projectId, "test_case", row.title, row.body, row.ref);
      await linkParent(sql, planId, caseId);
      await writeSteps(sql, caseId, row.steps);
    }
  }
}

function overview() {
  return [
    "LinksHub Portal end-to-end suite.",
    "",
    "Authentication & RBAC: TC_AUTH_001 - 005",
    "Clinic / Doctor Portal: TC_CLN_001 - 006",
    "Lab Admin & Order Management: TC_ADM_001 - 005",
    "Technician Workflow & Production: TC_TECH_001 - 005",
    "Quality Control: TC_QC_001 - 003",
    "Shipping & Logistics: TC_SHIP_001 - 003",
    "Billing, Invoicing & Payments: TC_INV_001 - 004",
    "End-to-End Golden Path: TC_E2E_001",
  ].join("\n");
}

async function addItem(
  sql: Awaited<ReturnType<typeof getSql>>,
  projectId: string,
  kind: "test_plan" | "test_case",
  title: string,
  body: string,
  externalRef: string,
) {
  const id = `suite-${externalRef.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  await sql`
    insert into work_items (
      id, project_id, kind, title, body, state, priority, severity, owner, area,
      external_ref, source, source_name, steps, expected
    ) values (
      ${id}, ${projectId}, ${kind}, ${title}, ${body}, 'new', 'medium', 'major', 'unassigned', '',
      ${externalRef}, 'board', '', '', ''
    )
    on conflict (id) do nothing
  `;
  return id;
}

async function linkParent(sql: Awaited<ReturnType<typeof getSql>>, parentId: string, childId: string) {
  await sql`
    insert into item_links (id, from_id, to_id, relation)
    values (${`link-${parentId}-${childId}`}, ${parentId}, ${childId}, 'parent')
    on conflict (id) do nothing
  `;
}

async function writeSteps(sql: Awaited<ReturnType<typeof getSql>>, caseId: string, steps: Step[]) {
  let position = 1;
  for (const step of steps) {
    const id = `${caseId}-s${position}`;
    await sql`
      insert into test_steps (id, case_id, position, action, expected)
      values (${id}, ${caseId}, ${position}, ${step.action}, ${step.expected})
      on conflict (id) do nothing
    `;
    position += 1;
  }
}
