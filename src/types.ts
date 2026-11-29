export type Category =
  | "Clothing"
  | "School Supplies"
  | "Household Items"
  | "Furniture"
  | "Electronics"
  | "Kitchen Items"
  | "Books"
  | "Others"
  | "Clothes"
  | "Appliances";

export const ALL_CATEGORIES: Category[] = [
  "Clothing",
  "School Supplies",
  "Household Items",
  "Furniture",
  "Electronics",
  "Kitchen Items",
  "Books",
  "Appliances",
  "Clothes",
  "Others",
];

export type CategoryFilter = "All" | Category;

export type ItemCondition = "Like New" | "Good" | "Fair";

export type ListingType = "Donation" | "Exchange";

export type ItemStatus =
  | "Available"
  | "Requested"
  | "Reserved"
  | "Donated"
  | "Exchanged"
  | "Completed";

export interface Item {
  id: string;
  title: string;
  description: string;
  category: Category;
  condition: ItemCondition;
  listingType: ListingType;
  exchangeFor?: string;
  status: ItemStatus;
  donorId: string;
  donorName: string;
  distanceKm: number;
  postedAgo: string;
  coins: number;
  image: string;
  details?: string;
  hidden?: boolean;
}

export type RequestStatus =
  | "Pending"
  | "Accepted"
  | "Rejected"
  | "Reserved"
  | "Completed"
  | "Cancelled";

export interface ItemRequest {
  id: string;
  itemId: string;
  itemTitle: string;
  requesterId: string;
  requesterName: string;
  donorId: string;
  donorName: string;
  type: "Donation Request" | "Exchange Proposal";
  exchangeOffer?: string;
  note: string;
  pickupTime: string;
  status: RequestStatus;
  createdAt: string;
}

export type ReportStatus = "Pending" | "Under Review" | "Resolved" | "Dismissed";

export type ReportReason =
  | "Damaged or unsafe item"
  | "Inappropriate content"
  | "Misleading description"
  | "Duplicate / spam"
  | "Prohibited item"
  | "Other safety concern";

export interface ListingReport {
  id: string;
  itemId: string;
  itemTitle: string;
  reporterId?: string;
  reporterName: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  resolutionAction?: "Listing Removed" | "Warning Issued" | "Dismissed" | "No Action Needed";
  resolutionNote?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  details: string;
}

export interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: "Community Member" | "Item Donor / Provider" | "Community Moderator" | "System Administrator";
  neighborhood: string;
  status: "Active" | "Suspended";
  itemsCount: number;
  joinedYear: number;
}

export interface FilterState {
  category: CategoryFilter;
  listingType: "All" | ListingType;
  condition: "All" | ItemCondition;
  query: string;
}

export interface CoinTransaction {
  id: string;
  userId: string;
  type: "earned" | "spent";
  amount: number;
  title: string;
  category: string;
  date: string;
  userName?: string;
  userRole?: string;
  referenceId?: string; // Request or Item ID for duplicate prevention
  reason?: string;      // Clear explanation of why coins were awarded
  isNonMonetary?: boolean; // Reinforces non-monetary community appreciation status
}

export type NotificationType =
  | "request"
  | "accepted"
  | "rejected"
  | "cancelled"
  | "completed"
  | "coins"
  | "warning"
  | "system"
  | "moderation"
  | "item"
  | "general";

export interface UserNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  date: string;
  /** ISO timestamp for precise relative-time display and sorting */
  timestamp?: string;
  read: boolean;
  tag?: string;
  link?: string;
  /** Notification category — drives icon and colour in the panel */
  type?: NotificationType;
}

