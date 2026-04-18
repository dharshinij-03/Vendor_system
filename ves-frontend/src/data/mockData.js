export const statsByRole = {
  admin: [
    { label: "Total Users", value: "42" },
    { label: "Total Vendors", value: "19" },
    { label: "Active Vendors", value: "13" },
  ],
  manager: [
    { label: "Pending Requirements", value: "5" },
    { label: "Pending Proposals", value: "8" },
    { label: "Pending Agreements", value: "3" },
  ],
  procurement: [
    { label: "Vendor Requests", value: "4" },
    { label: "Open Requirements", value: "9" },
    { label: "Proposal Evaluations", value: "12" },
  ],
  vendor: [
    { label: "Approved Requirements", value: "7" },
    { label: "Submitted Proposals", value: "4" },
    { label: "Active Agreements", value: "2" },
  ],
};

export const vendors = [
  { id: "v1", name: "TechBuild Corp", status: "Approved", category: "IT Infrastructure", rating: "4.7/5" },
  { id: "v2", name: "SwiftSupply Ltd", status: "Pending", category: "Logistics", rating: "N/A" },
  { id: "v3", name: "BuildRight Co", status: "Approved", category: "Construction", rating: "4.2/5" },
];

export const requirements = [
  { id: "r1", title: "Cloud Infrastructure", priority: "High", status: "Approved", budget: 500000 },
  { id: "r2", title: "Security Upgrade", priority: "Medium", status: "Pending", budget: 150000 },
];
