// Hardcoded users. The assignment allows this instead of a real auth system.
// Kept free of imports so scripts/generate-seed.ts can load it with plain Node.

export type Role = "manager" | "employee";

export interface Person {
  id: string;
  name: string;
  title: string;
  role: Role;
}

export const MANAGER: Person = {
  id: "m01",
  name: "Ritika Sen",
  title: "Team Manager",
  role: "manager",
};

export const EMPLOYEES: Person[] = [
  ["e01", "Aarav Mehta", "Sales Executive"],
  ["e02", "Priya Nair", "Accounts Executive"],
  ["e03", "Rohan Das", "Operations Associate"],
  ["e04", "Sneha Kulkarni", "Customer Support Lead"],
  ["e05", "Vikram Rao", "Software Developer"],
  ["e06", "Ananya Iyer", "Graphic Designer"],
  ["e07", "Kabir Malhotra", "Sales Executive"],
  ["e08", "Meera Joshi", "HR Associate"],
  ["e09", "Arjun Bose", "Software Developer"],
  ["e10", "Ishita Ghosh", "QA Analyst"],
  ["e11", "Nikhil Verma", "Logistics Coordinator"],
  ["e12", "Tanvi Shah", "Marketing Associate"],
  ["e13", "Siddharth Pillai", "Operations Associate"],
  ["e14", "Kavya Reddy", "Accounts Executive"],
  ["e15", "Rahul Chatterjee", "Customer Support Agent"],
  ["e16", "Pooja Banerjee", "Content Writer"],
  ["e17", "Aditya Kapoor", "Business Analyst"],
  ["e18", "Neha Saxena", "Procurement Associate"],
  ["e19", "Farhan Qureshi", "Software Developer"],
  ["e20", "Diya Mukherjee", "Customer Support Agent"],
].map(([id, name, title]) => ({ id, name, title, role: "employee" as const }));

export const ALL_USERS: Person[] = [MANAGER, ...EMPLOYEES];

// Shared demo password, shown on the login page.
export const DEMO_PASSWORD = "crystal2026";

export function findUser(id: string): Person | undefined {
  return ALL_USERS.find((u) => u.id === id);
}

export function findEmployee(id: string): Person | undefined {
  return EMPLOYEES.find((u) => u.id === id);
}
