/**
 * Database Seeder
 * Run: npm run seed
 * Seeds: Admin, Manager, Procurement users + sample vendors and requirements
 */
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const Requirement = require('../models/Requirement');
const Proposal = require('../models/Proposal');
const Agreement = require('../models/Agreement');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ves_db';

const seed = async () => {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to DB for seeding...');

  // Clear existing data
  await User.deleteMany({});
  await Vendor.deleteMany({});
  await Requirement.deleteMany({});
  await Proposal.deleteMany({});
  await Agreement.deleteMany({});
  console.log('Cleared existing data');

  // ─── Create Users ──────────────────────────────────────────────
  const adminUser = await User.create({
    name: 'Sarah Chen', email: 'admin@ves.com',
    password: 'admin123', role: 'admin', status: 'active',
  });

  const managerUser = await User.create({
    name: 'James Wright', email: 'manager@ves.com',
    password: 'manager123', role: 'manager', status: 'active',
  });

  const procUser = await User.create({
    name: 'Priya Nair', email: 'procurement@ves.com',
    password: 'proc123', role: 'procurement', status: 'active',
  });

  const vendor1User = await User.create({
    name: 'TechBuild Corp', email: 'techbuild@vendor.com',
    password: 'vendor123', role: 'vendor', status: 'active',
  });

  const vendor2User = await User.create({
    name: 'SwiftSupply Ltd', email: 'swift@vendor.com',
    password: 'vendor123', role: 'vendor', status: 'active',
  });

  const vendor3User = await User.create({
    name: 'BuildRight Co', email: 'buildright@vendor.com',
    password: 'vendor123', role: 'vendor', status: 'active',
  });

  // ─── Create Vendor Profiles ────────────────────────────────────
  const vendor1 = await Vendor.create({
    user: vendor1User._id, companyName: 'TechBuild Corp',
    category: 'IT Infrastructure', description: 'Leading IT infrastructure and cloud solutions provider',
    phone: '+91 98765 43210', country: 'India', status: 'approved',
    approvedBy: procUser._id, approvedAt: new Date(),
  });

  const vendor2 = await Vendor.create({
    user: vendor2User._id, companyName: 'SwiftSupply Ltd',
    category: 'Logistics', description: 'End-to-end logistics and supply chain management',
    phone: '+971 50 123 4567', country: 'UAE', status: 'pending',
  });

  const vendor3 = await Vendor.create({
    user: vendor3User._id, companyName: 'BuildRight Co',
    category: 'Construction', description: 'Civil and interior construction specialists',
    phone: '+91 99887 76655', country: 'India', status: 'approved',
    approvedBy: procUser._id, approvedAt: new Date(),
  });

  // ─── Create Requirements ────────────────────────────────────────
  const requirements = await Requirement.create([
    {
      title: 'Cloud Infrastructure Setup',
      description: 'Setup AWS-based cloud infrastructure for main office with multi-region redundancy, auto-scaling, and managed Kubernetes.',
      budget: 500000, deadline: new Date('2024-06-30'), priority: 'high',
      status: 'approved', createdBy: procUser._id,
      approvedBy: managerUser._id, approvedAt: new Date(),
    },
    {
      title: 'Office Furniture Procurement',
      description: 'Purchase ergonomic furniture for new wing covering 200 workstations.',
      budget: 120000, deadline: new Date('2024-05-15'), priority: 'medium',
      status: 'pending', createdBy: procUser._id,
    },
    {
      title: 'Security System Upgrade',
      description: 'Full CCTV and access control overhaul across all office premises.',
      budget: 80000, deadline: new Date('2024-07-01'), priority: 'low',
      status: 'approved', createdBy: procUser._id,
      approvedBy: managerUser._id, approvedAt: new Date(),
    },
  ]);

  // ─── Create approved proposal + finalized digital agreement ─────────────────
  const approvedReq = requirements[0];
  const approvedProposal = await Proposal.create({
    requirement: approvedReq._id,
    vendor: vendor1._id,
    proposedPrice: 475000,
    timeline: '45 days',
    technicalDetails: 'AWS multi-AZ architecture with managed EKS and CI/CD pipeline.',
    methodology: 'Agile delivery with weekly milestones',
    status: 'approved',
    shortlistedBy: procUser._id,
    shortlistedAt: new Date(),
    approvedBy: managerUser._id,
    approvedAt: new Date(),
  });

  await Agreement.create({
    proposal: approvedProposal._id,
    requirement: approvedReq._id,
    vendor: vendor1._id,
    createdBy: procUser._id,
    assignedManager: managerUser._id,
    finalPrice: 470000,
    termsAndConditions: 'Standard VES enterprise terms with SLA, security controls, and penalty clauses.',
    paymentTerms: '40% upfront, 30% mid-delivery, 30% on completion and acceptance.',
    deliveryTerms: 'Delivery in 3 milestones with signed acceptance for each milestone.',
    executionTimeline: 'Kickoff + 45 calendar days',
    validityDate: new Date('2026-12-31'),
    status: 'finalized',
    workflowStatus: 'finalized',
    version: 2,
    isLocked: true,
    vendorAction: 'accepted',
    digitalAcknowledgement: {
      confirmed: true,
      acceptedAt: new Date(),
      user: vendor1User._id,
    },
    vendorSignedAt: new Date(),
    finalizedBy: managerUser._id,
    finalizedAt: new Date(),
    history: [
      {
        at: new Date(),
        user: procUser._id,
        role: 'procurement',
        action: 'digital_draft_created',
        notes: 'Seeded draft created',
      },
      {
        at: new Date(),
        user: vendor1User._id,
        role: 'vendor',
        action: 'vendor_accepted',
        notes: 'Seeded vendor acceptance',
      },
      {
        at: new Date(),
        user: managerUser._id,
        role: 'manager',
        action: 'manager_approved',
        notes: 'Seeded manager final approval',
      },
    ],
  });

  console.log('\n✅ Seed complete! Test credentials:');
  console.log('─────────────────────────────────────────');
  console.log('  Admin       → admin@ves.com      / admin123');
  console.log('  Manager     → manager@ves.com    / manager123');
  console.log('  Procurement → procurement@ves.com / proc123');
  console.log('  Vendor 1    → techbuild@vendor.com / vendor123');
  console.log('  Vendor 2    → swift@vendor.com    / vendor123');
  console.log('  Includes one finalized digital agreement for techbuild@vendor.com');
  console.log('─────────────────────────────────────────');

  await mongoose.disconnect();
  process.exit(0);
};

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
