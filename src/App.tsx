import React, { useState, useEffect, useMemo } from 'react';
import { fetchFplData, mapFplPlayers, buildPremierLeagueStandings, type FplPayload, type FplStanding } from './fpl';
import { getIndividualCaptainBonus, resolveEffectiveCaptainId, loadCaptaincySelection, saveCaptaincySelection } from './captaincy';
import {
  Home,
  Users,
  ArrowLeftRight,
  Layers,
  Trophy,
  Calendar,
  BarChart3,
  Award,
  History,
  User,
  Shield,
  Crown,
  Star,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  AlertTriangle,
  Info,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Clock,
  RefreshCw,
  Plus,
  Lock,
  Unlock,
  Menu,
  Zap,
  Target,
  Activity,
  Shirt,
  Medal,
  RotateCcw,
  Eye,
  List,
  LayoutGrid,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';

// ============================================================================
// TYPES & INTERFACES (Ready for future REST / GraphQL Football Data API)
// ============================================================================

type NavSection =
  | 'home'
  | 'my-team'
  | 'transfers'
  | 'groups'
  | 'leagues'
  | 'fixtures'
  | 'statistics'
  | 'points'
  | 'history'
  | 'profile';

type Position = 'GKP' | 'DEF' | 'MID' | 'FWD';
type GroupGrade = 'S' | 'A' | 'B' | 'C' | 'D';
type Formation = '3-4-3' | '3-5-2' | '4-3-3' | '4-4-2' | '4-5-1' | '5-3-2' | '5-4-1';

interface Club {
  code: string;
  name: string;
  shortName: string;
  primary: string;
  secondary: string;
  pattern: 'solid' | 'stripes' | 'hoops' | 'sash' | 'sleeves';
  gkColor: string;
}

interface PlayerFixture {
  opponent: string;
  isHome: boolean;
  fdr: 1 | 2 | 3 | 4 | 5;
  gw: number;
}

interface Player {
  id: number;
  fplId?: number;
  isDemoFallback?: boolean;
  name: string;
  webName: string;
  club: string;
  position: Position;
  price: number; // in £m
  totalPoints: number;
  gwPoints: number;
  gwMinutes?: number;
  form: number[];
  formAvg: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  bonus: number;
  ictIndex: number;
  xG: number;
  xA: number;
  ownership: number;
  minutes: number;
  saves: number;
  status: 'fit' | 'doubt' | 'injured';
  gwEvents: string;
  nextFixtures: PlayerFixture[];
}

interface FTPLGroup {
  id: string;
  number: number; // Assigned by creation order; reusable when freed
  color: string;
  colorName: string;
  memberIds: number[]; // Strictly 2 or 3 players
}

interface TransferRecord {
  id: string;
  gw: number;
  outPlayerId: number;
  inPlayerId: number;
  groupNumber: number;
  priceDiff: number;
  timestamp: string;
}

interface LeagueEntry {
  rank: number;
  prevRank: number;
  teamName: string;
  username: string;
  activeGwPoints: number;
  completedGwPoints: number;
  totalPoints: number;
  isUser?: boolean;
  captainGroupGrade: GroupGrade;
}

interface League {
  id: string;
  name: string;
  type: 'global' | 'private' | 'public';
  code?: string;
  entries: LeagueEntry[];
}

interface FixtureMatch {
  id: string;
  gw: number;
  homeClub: string;
  awayClub: string;
  homeScore?: number;
  awayScore?: number;
  kickoff: string;
  status: 'completed' | 'live' | 'upcoming';
  homeFdr: 1 | 2 | 3 | 4 | 5;
  awayFdr: 1 | 2 | 3 | 4 | 5;
  events?: string[];
}

interface UserProfile {
  username: string;
  teamName: string;
  managerName: string;
  region: string;
  favoriteClub: string;
  badgeShape: 'shield' | 'hexagon' | 'circle' | 'diamond';
  badgeEmblem: 'crown' | 'bolt' | 'star' | 'flame' | 'target' | 'shield';
  badgePrimary: string;
  badgeSecondary: string;
  seasonCustomised: boolean;
  lastCustomisedDate: string | null;
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

// ============================================================================
// CONSTANTS & SAMPLE FOOTBALL DATA
// ============================================================================

const GROUP_PALETTE = [
  { hex: '#00FF87', name: 'Electric Mint' },
  { hex: '#04F5FF', name: 'Neon Cyan' },
  { hex: '#FFD700', name: 'Championship Gold' },
  { hex: '#FF5E99', name: 'Crimson Rose' },
  { hex: '#A78BFA', name: 'Royal Violet' },
  { hex: '#FB923C', name: 'Solar Amber' },
  { hex: '#38BDF8', name: 'Sky Pulse' },
  { hex: '#F472B6', name: 'Magenta Spark' },
];

const CLUBS: Record<string, Club> = {
  ARS: { code: 'ARS', name: 'Arsenal', shortName: 'ARS', primary: '#EF0107', secondary: '#FFFFFF', pattern: 'sleeves', gkColor: '#00B2A9' },
  MCI: { code: 'MCI', name: 'Manchester City', shortName: 'MCI', primary: '#6CABDD', secondary: '#1C2C5B', pattern: 'solid', gkColor: '#FF6B00' },
  LIV: { code: 'LIV', name: 'Liverpool', shortName: 'LIV', primary: '#C8102E', secondary: '#F6EB61', pattern: 'solid', gkColor: '#1E293B' },
  BHA: { code: 'BHA', name: 'Brighton', shortName: 'BHA', primary: '#0057B8', secondary: '#FFFFFF', pattern: 'stripes', gkColor: '#F97316' },
  LEE: { code: 'LEE', name: 'Leeds United', shortName: 'LEE', primary: '#F8FAFC', secondary: '#1D428A', pattern: 'solid', gkColor: '#10B981' },
  CHE: { code: 'CHE', name: 'Chelsea', shortName: 'CHE', primary: '#034694', secondary: '#FFFFFF', pattern: 'solid', gkColor: '#FDE047' },
  BOU: { code: 'BOU', name: 'Bournemouth', shortName: 'BOU', primary: '#DA291C', secondary: '#111827', pattern: 'stripes', gkColor: '#06B6D4' },
  BRE: { code: 'BRE', name: 'Brentford', shortName: 'BRE', primary: '#E30613', secondary: '#FFFFFF', pattern: 'stripes', gkColor: '#6366F1' },
  HUL: { code: 'HUL', name: 'Hull City', shortName: 'HUL', primary: '#F59E0B', secondary: '#111827', pattern: 'stripes', gkColor: '#3B82F6' },
  TOT: { code: 'TOT', name: 'Tottenham Hotspur', shortName: 'TOT', primary: '#F8FAFC', secondary: '#132257', pattern: 'solid', gkColor: '#8B5CF6' },
  NEW: { code: 'NEW', name: 'Newcastle United', shortName: 'NEW', primary: '#1F2937', secondary: '#FFFFFF', pattern: 'stripes', gkColor: '#0EA5E9' },
  AVL: { code: 'AVL', name: 'Aston Villa', shortName: 'AVL', primary: '#670E36', secondary: '#95BFE5', pattern: 'sleeves', gkColor: '#10B981' },
  EVE: { code: 'EVE', name: 'Everton', shortName: 'EVE', primary: '#003399', secondary: '#FFFFFF', pattern: 'solid', gkColor: '#84CC16' },
  COV: { code: 'COV', name: 'Coventry City', shortName: 'COV', primary: '#38BDF8', secondary: '#1E3A8A', pattern: 'stripes', gkColor: '#F43F5E' },
  NFO: { code: 'NFO', name: "Nott'm Forest", shortName: 'NFO', primary: '#DD0000', secondary: '#FFFFFF', pattern: 'solid', gkColor: '#F59E0B' },
  FUL: { code: 'FUL', name: 'Fulham', shortName: 'FUL', primary: '#F8FAFC', secondary: '#111827', pattern: 'sash', gkColor: '#EC4899' },
  IPS: { code: 'IPS', name: 'Ipswich Town', shortName: 'IPS', primary: '#0044A9', secondary: '#FFFFFF', pattern: 'solid', gkColor: '#F43F5E' },
  MUN: { code: 'MUN', name: 'Manchester United', shortName: 'MUN', primary: '#DA291C', secondary: '#111827', pattern: 'solid', gkColor: '#22C55E' },
  SUN: { code: 'SUN', name: 'Sunderland', shortName: 'SUN', primary: '#DC2626', secondary: '#FFFFFF', pattern: 'stripes', gkColor: '#0D9488' },
  CRY: { code: 'CRY', name: 'Crystal Palace', shortName: 'CRY', primary: '#1B458F', secondary: '#C4122E', pattern: 'stripes', gkColor: '#14B8A6' },
};

const PLAYERS: Player[] = [
  // GKP
  { id: 1, name: 'David Raya', webName: 'Raya', club: 'ARS', position: 'GKP', price: 5.6, totalPoints: 72, gwPoints: 7, form: [6, 2, 6, 8, 7], formAvg: 5.8, goals: 0, assists: 0, cleanSheets: 7, bonus: 8, ictIndex: 31.2, xG: 0.0, xA: 0.1, ownership: 29.4, minutes: 1350, saves: 41, status: 'fit', gwEvents: '90m, CS, 3 Saves, 1 Bonus', nextFixtures: [{ opponent: 'EVE', isHome: true, fdr: 2, gw: 16 }, { opponent: 'CRY', isHome: false, fdr: 3, gw: 17 }, { opponent: 'IPS', isHome: true, fdr: 1, gw: 18 }] },
  { id: 2, name: 'Caoimhin Kelleher', webName: 'Kelleher', club: 'BRE', position: 'GKP', price: 4.5, totalPoints: 54, gwPoints: 4, form: [3, 5, 2, 6, 4], formAvg: 4.0, goals: 0, assists: 1, cleanSheets: 3, bonus: 6, ictIndex: 38.5, xG: 0.0, xA: 0.3, ownership: 12.8, minutes: 1350, saves: 64, status: 'fit', gwEvents: '90m, 6 Saves', nextFixtures: [{ opponent: 'CHE', isHome: false, fdr: 4, gw: 16 }, { opponent: 'NFO', isHome: true, fdr: 3, gw: 17 }, { opponent: 'BHA', isHome: false, fdr: 3, gw: 18 }] },
  { id: 3, name: 'Alisson Becker', webName: 'Alisson', club: 'LIV', position: 'GKP', price: 5.5, totalPoints: 66, gwPoints: 6, form: [6, 6, 2, 7, 6], formAvg: 5.4, goals: 0, assists: 0, cleanSheets: 6, bonus: 5, ictIndex: 27.4, xG: 0.0, xA: 0.0, ownership: 16.2, minutes: 1170, saves: 36, status: 'fit', gwEvents: '90m, CS, 2 Saves', nextFixtures: [{ opponent: 'FUL', isHome: true, fdr: 2, gw: 16 }, { opponent: 'TOT', isHome: false, fdr: 4, gw: 17 }, { opponent: 'LEE', isHome: true, fdr: 1, gw: 18 }] },
  { id: 4, name: 'Andre Onana', webName: 'Onana', club: 'MUN', position: 'GKP', price: 5.1, totalPoints: 61, gwPoints: 3, form: [2, 7, 6, 2, 3], formAvg: 4.0, goals: 0, assists: 0, cleanSheets: 5, bonus: 7, ictIndex: 33.0, xG: 0.0, xA: 0.0, ownership: 14.5, minutes: 1350, saves: 49, status: 'fit', gwEvents: '90m, 3 Saves', nextFixtures: [{ opponent: 'MCI', isHome: false, fdr: 5, gw: 16 }, { opponent: 'BOU', isHome: true, fdr: 2, gw: 17 }, { opponent: 'SUN', isHome: false, fdr: 2, gw: 18 }] },
  { id: 5, name: 'Matz Sels', webName: 'Sels', club: 'NFO', position: 'GKP', price: 4.7, totalPoints: 64, gwPoints: 6, form: [6, 2, 7, 3, 6], formAvg: 4.8, goals: 0, assists: 0, cleanSheets: 6, bonus: 6, ictIndex: 29.8, xG: 0.0, xA: 0.0, ownership: 11.4, minutes: 1350, saves: 45, status: 'fit', gwEvents: '90m, CS, 3 Saves', nextFixtures: [{ opponent: 'AVL', isHome: true, fdr: 3, gw: 16 }, { opponent: 'BRE', isHome: false, fdr: 3, gw: 17 }, { opponent: 'TOT', isHome: true, fdr: 3, gw: 18 }] },
  { id: 6, name: 'Jordan Pickford', webName: 'Pickford', club: 'EVE', position: 'GKP', price: 4.9, totalPoints: 58, gwPoints: 5, form: [2, 6, 6, 3, 5], formAvg: 4.4, goals: 0, assists: 0, cleanSheets: 5, bonus: 5, ictIndex: 30.1, xG: 0.0, xA: 0.1, ownership: 15.1, minutes: 1350, saves: 47, status: 'fit', gwEvents: '90m, CS', nextFixtures: [{ opponent: 'ARS', isHome: false, fdr: 5, gw: 16 }, { opponent: 'CHE', isHome: true, fdr: 4, gw: 17 }, { opponent: 'MCI', isHome: false, fdr: 5, gw: 18 }] },

  // DEF
  { id: 7, name: 'Virgil van Dijk', webName: 'Van Dijk', club: 'LIV', position: 'DEF', price: 6.4, totalPoints: 79, gwPoints: 6, form: [6, 8, 2, 6, 6], formAvg: 5.6, goals: 2, assists: 1, cleanSheets: 7, bonus: 9, ictIndex: 74.2, xG: 1.8, xA: 0.9, ownership: 28.9, minutes: 1350, saves: 0, status: 'fit', gwEvents: '90m, CS', nextFixtures: [{ opponent: 'FUL', isHome: true, fdr: 2, gw: 16 }, { opponent: 'TOT', isHome: false, fdr: 4, gw: 17 }, { opponent: 'LEE', isHome: true, fdr: 1, gw: 18 }] },
  { id: 8, name: 'Josko Gvardiol', webName: 'Gvardiol', club: 'MCI', position: 'DEF', price: 6.2, totalPoints: 81, gwPoints: 8, form: [2, 6, 9, 1, 8], formAvg: 5.2, goals: 2, assists: 4, cleanSheets: 5, bonus: 8, ictIndex: 82.6, xG: 2.5, xA: 1.4, ownership: 31.7, minutes: 1290, saves: 0, status: 'fit', gwEvents: '90m, 1G, 2 Bonus', nextFixtures: [{ opponent: 'MUN', isHome: true, fdr: 3, gw: 16 }, { opponent: 'AVL', isHome: false, fdr: 4, gw: 17 }, { opponent: 'EVE', isHome: true, fdr: 2, gw: 18 }] },
  { id: 9, name: 'Gabriel Magalhaes', webName: 'Gabriel', club: 'ARS', position: 'DEF', price: 6.3, totalPoints: 81, gwPoints: 6, form: [6, 2, 9, 6, 6], formAvg: 5.8, goals: 3, assists: 0, cleanSheets: 7, bonus: 10, ictIndex: 79.4, xG: 2.9, xA: 0.4, ownership: 33.4, minutes: 1310, saves: 0, status: 'fit', gwEvents: '90m, CS', nextFixtures: [{ opponent: 'EVE', isHome: true, fdr: 2, gw: 16 }, { opponent: 'CRY', isHome: false, fdr: 3, gw: 17 }, { opponent: 'IPS', isHome: true, fdr: 1, gw: 18 }] },
  { id: 10, name: 'Luka Vuskovic', webName: 'Vuskovic', club: 'BHA', position: 'DEF', price: 4.8, totalPoints: 58, gwPoints: 2, form: [5, 7, 1, 6, 2], formAvg: 4.2, goals: 3, assists: 2, cleanSheets: 2, bonus: 6, ictIndex: 71.0, xG: 1.9, xA: 2.2, ownership: 19.3, minutes: 1275, saves: 0, status: 'fit', gwEvents: '90m', nextFixtures: [{ opponent: 'IPS', isHome: true, fdr: 2, gw: 16 }, { opponent: 'LEE', isHome: false, fdr: 2, gw: 17 }, { opponent: 'MUN', isHome: true, fdr: 3, gw: 18 }] },
  { id: 11, name: 'Antonee Robinson', webName: 'Robinson', club: 'FUL', position: 'DEF', price: 4.9, totalPoints: 64, gwPoints: 5, form: [6, 5, 2, 8, 5], formAvg: 5.2, goals: 0, assists: 5, cleanSheets: 4, bonus: 8, ictIndex: 69.5, xG: 0.4, xA: 3.6, ownership: 21.0, minutes: 1350, saves: 0, status: 'fit', gwEvents: '90m, 1A', nextFixtures: [{ opponent: 'LIV', isHome: false, fdr: 5, gw: 16 }, { opponent: 'COV', isHome: true, fdr: 1, gw: 17 }, { opponent: 'CHE', isHome: false, fdr: 4, gw: 18 }] },
  { id: 12, name: 'Jeremie Frimpong', webName: 'Frimpong', club: 'LIV', position: 'DEF', price: 6.5, totalPoints: 75, gwPoints: 8, form: [6, 5, 6, 7, 8], formAvg: 6.4, goals: 3, assists: 3, cleanSheets: 7, bonus: 11, ictIndex: 96.4, xG: 1.2, xA: 4.8, ownership: 26.5, minutes: 1210, saves: 0, status: 'fit', gwEvents: '90m, CS, 1A, 1 Bonus', nextFixtures: [{ opponent: 'FUL', isHome: true, fdr: 2, gw: 16 }, { opponent: 'TOT', isHome: false, fdr: 4, gw: 17 }, { opponent: 'LEE', isHome: true, fdr: 1, gw: 18 }] },
  { id: 13, name: 'William Saliba', webName: 'Saliba', club: 'ARS', position: 'DEF', price: 6.1, totalPoints: 72, gwPoints: 7, form: [6, 2, 6, 6, 7], formAvg: 5.4, goals: 1, assists: 0, cleanSheets: 7, bonus: 7, ictIndex: 55.8, xG: 0.9, xA: 0.3, ownership: 34.0, minutes: 1350, saves: 0, status: 'fit', gwEvents: '90m, CS, 1 Bonus', nextFixtures: [{ opponent: 'EVE', isHome: true, fdr: 2, gw: 16 }, { opponent: 'CRY', isHome: false, fdr: 3, gw: 17 }, { opponent: 'IPS', isHome: true, fdr: 1, gw: 18 }] },
  { id: 14, name: 'Pedro Porro', webName: 'Porro', club: 'TOT', position: 'DEF', price: 5.6, totalPoints: 67, gwPoints: 5, form: [2, 8, 6, 2, 5], formAvg: 4.6, goals: 2, assists: 3, cleanSheets: 4, bonus: 7, ictIndex: 88.2, xG: 1.7, xA: 3.1, ownership: 24.8, minutes: 1320, saves: 0, status: 'fit', gwEvents: '90m, 1A', nextFixtures: [{ opponent: 'COV', isHome: false, fdr: 2, gw: 16 }, { opponent: 'LIV', isHome: true, fdr: 5, gw: 17 }, { opponent: 'NFO', isHome: false, fdr: 3, gw: 18 }] },
  { id: 15, name: 'Lewis Hall', webName: 'Hall', club: 'NEW', position: 'DEF', price: 4.6, totalPoints: 57, gwPoints: 6, form: [6, 2, 5, 7, 6], formAvg: 5.2, goals: 0, assists: 3, cleanSheets: 5, bonus: 5, ictIndex: 58.1, xG: 0.4, xA: 2.3, ownership: 13.9, minutes: 1180, saves: 0, status: 'fit', gwEvents: '90m, CS', nextFixtures: [{ opponent: 'LEE', isHome: true, fdr: 2, gw: 16 }, { opponent: 'IPS', isHome: false, fdr: 2, gw: 17 }, { opponent: 'AVL', isHome: true, fdr: 3, gw: 18 }] },
  { id: 16, name: 'Ola Aina', webName: 'Aina', club: 'NFO', position: 'DEF', price: 4.9, totalPoints: 65, gwPoints: 7, form: [6, 2, 9, 2, 7], formAvg: 5.2, goals: 2, assists: 1, cleanSheets: 6, bonus: 7, ictIndex: 59.0, xG: 1.1, xA: 1.2, ownership: 17.6, minutes: 1315, saves: 0, status: 'fit', gwEvents: '90m, CS, 1 Bonus', nextFixtures: [{ opponent: 'AVL', isHome: true, fdr: 3, gw: 16 }, { opponent: 'BRE', isHome: false, fdr: 3, gw: 17 }, { opponent: 'TOT', isHome: true, fdr: 3, gw: 18 }] },
  { id: 17, name: 'Marc Cucurella', webName: 'Cucurella', club: 'CHE', position: 'DEF', price: 5.2, totalPoints: 55, gwPoints: 5, form: [2, 6, 5, 2, 5], formAvg: 4.0, goals: 1, assists: 2, cleanSheets: 4, bonus: 4, ictIndex: 54.3, xG: 0.7, xA: 1.8, ownership: 9.8, minutes: 1190, saves: 0, status: 'fit', gwEvents: '90m, 1A', nextFixtures: [{ opponent: 'BRE', isHome: true, fdr: 3, gw: 16 }, { opponent: 'EVE', isHome: false, fdr: 2, gw: 17 }, { opponent: 'FUL', isHome: true, fdr: 2, gw: 18 }] },
  { id: 18, name: 'Milos Kerkez', webName: 'Kerkez', club: 'BOU', position: 'DEF', price: 4.6, totalPoints: 53, gwPoints: 4, form: [2, 8, 2, 6, 4], formAvg: 4.4, goals: 1, assists: 3, cleanSheets: 3, bonus: 5, ictIndex: 56.9, xG: 0.8, xA: 2.5, ownership: 8.7, minutes: 1290, saves: 0, status: 'fit', gwEvents: '90m, 1A', nextFixtures: [{ opponent: 'HUL', isHome: true, fdr: 2, gw: 16 }, { opponent: 'MUN', isHome: false, fdr: 3, gw: 17 }, { opponent: 'CRY', isHome: true, fdr: 2, gw: 18 }] },

  // MID
  { id: 19, name: 'Florian Wirtz', webName: 'Wirtz', club: 'LIV', position: 'MID', price: 10.2, totalPoints: 112, gwPoints: 12, form: [9, 8, 11, 12, 12], formAvg: 10.4, goals: 3, assists: 5, cleanSheets: 5, bonus: 15, ictIndex: 156.4, xG: 4.1, xA: 6.8, ownership: 44.2, minutes: 1210, saves: 0, status: 'fit', gwEvents: '90m, 1G, 1A, 3 Bonus', nextFixtures: [{ opponent: 'FUL', isHome: true, fdr: 2, gw: 16 }, { opponent: 'TOT', isHome: false, fdr: 4, gw: 17 }, { opponent: 'LEE', isHome: true, fdr: 1, gw: 18 }] },
  { id: 20, name: 'Cole Palmer', webName: 'Palmer', club: 'CHE', position: 'MID', price: 11.0, totalPoints: 126, gwPoints: 11, form: [8, 12, 7, 14, 11], formAvg: 10.4, goals: 11, assists: 6, cleanSheets: 4, bonus: 18, ictIndex: 169.2, xG: 8.9, xA: 5.5, ownership: 57.1, minutes: 1315, saves: 0, status: 'fit', gwEvents: '90m, 1G, 2 Bonus', nextFixtures: [{ opponent: 'BRE', isHome: true, fdr: 3, gw: 16 }, { opponent: 'EVE', isHome: false, fdr: 2, gw: 17 }, { opponent: 'FUL', isHome: true, fdr: 2, gw: 18 }] },
  { id: 21, name: 'Bukayo Saka', webName: 'Saka', club: 'ARS', position: 'MID', price: 10.5, totalPoints: 118, gwPoints: 10, form: [7, 13, 9, 5, 10], formAvg: 8.8, goals: 8, assists: 10, cleanSheets: 6, bonus: 16, ictIndex: 162.8, xG: 6.7, xA: 8.2, ownership: 48.3, minutes: 1260, saves: 0, status: 'fit', gwEvents: '90m, 1G, 1 Bonus', nextFixtures: [{ opponent: 'EVE', isHome: true, fdr: 2, gw: 16 }, { opponent: 'CRY', isHome: false, fdr: 3, gw: 17 }, { opponent: 'IPS', isHome: true, fdr: 1, gw: 18 }] },
  { id: 22, name: 'Bryan Mbeumo', webName: 'Mbeumo', club: 'MUN', position: 'MID', price: 7.8, totalPoints: 101, gwPoints: 9, form: [5, 8, 2, 11, 9], formAvg: 7.0, goals: 9, assists: 3, cleanSheets: 3, bonus: 12, ictIndex: 124.7, xG: 6.2, xA: 3.1, ownership: 36.2, minutes: 1350, saves: 0, status: 'fit', gwEvents: '90m, 1G, 2 Bonus', nextFixtures: [{ opponent: 'CHE', isHome: false, fdr: 4, gw: 16 }, { opponent: 'NFO', isHome: true, fdr: 3, gw: 17 }, { opponent: 'BHA', isHome: false, fdr: 3, gw: 18 }] },
  { id: 23, name: 'Morgan Rogers', webName: 'Rogers', club: 'CHE', position: 'MID', price: 5.5, totalPoints: 66, gwPoints: 3, form: [7, 2, 8, 3, 3], formAvg: 4.6, goals: 4, assists: 4, cleanSheets: 3, bonus: 5, ictIndex: 91.2, xG: 3.8, xA: 3.2, ownership: 22.4, minutes: 1240, saves: 0, status: 'fit', gwEvents: '82m, 1 Pt', nextFixtures: [{ opponent: 'NFO', isHome: false, fdr: 3, gw: 16 }, { opponent: 'MCI', isHome: true, fdr: 4, gw: 17 }, { opponent: 'NEW', isHome: false, fdr: 4, gw: 18 }] },
  { id: 24, name: 'Son Heung-min', webName: 'Son', club: 'TOT', position: 'MID', price: 9.8, totalPoints: 84, gwPoints: 8, form: [2, 10, 6, 7, 8], formAvg: 6.6, goals: 6, assists: 5, cleanSheets: 3, bonus: 10, ictIndex: 118.4, xG: 5.4, xA: 4.1, ownership: 18.6, minutes: 1040, saves: 0, status: 'fit', gwEvents: '90m, 1G, 1 Bonus', nextFixtures: [{ opponent: 'COV', isHome: false, fdr: 2, gw: 16 }, { opponent: 'LIV', isHome: true, fdr: 5, gw: 17 }, { opponent: 'NFO', isHome: false, fdr: 3, gw: 18 }] },
  { id: 25, name: 'Bruno Fernandes', webName: 'B.Fernandes', club: 'MUN', position: 'MID', price: 8.5, totalPoints: 82, gwPoints: 7, form: [9, 6, 3, 8, 7], formAvg: 6.6, goals: 4, assists: 7, cleanSheets: 4, bonus: 11, ictIndex: 138.0, xG: 4.5, xA: 6.1, ownership: 19.8, minutes: 1310, saves: 0, status: 'fit', gwEvents: '90m, 1G', nextFixtures: [{ opponent: 'MCI', isHome: false, fdr: 5, gw: 16 }, { opponent: 'BOU', isHome: true, fdr: 2, gw: 17 }, { opponent: 'SUN', isHome: false, fdr: 2, gw: 18 }] },
  { id: 26, name: 'Martin Odegaard', webName: 'Odegaard', club: 'ARS', position: 'MID', price: 8.3, totalPoints: 62, gwPoints: 6, form: [5, 7, 8, 3, 6], formAvg: 5.8, goals: 2, assists: 5, cleanSheets: 5, bonus: 7, ictIndex: 98.3, xG: 2.1, xA: 4.7, ownership: 11.9, minutes: 870, saves: 0, status: 'fit', gwEvents: '88m, 1A, 1 Bonus', nextFixtures: [{ opponent: 'EVE', isHome: true, fdr: 2, gw: 16 }, { opponent: 'CRY', isHome: false, fdr: 3, gw: 17 }, { opponent: 'IPS', isHome: true, fdr: 1, gw: 18 }] },
  { id: 27, name: 'Harvey Barnes', webName: 'Barnes', club: 'NEW', position: 'MID', price: 7.3, totalPoints: 72, gwPoints: 6, form: [2, 9, 5, 6, 6], formAvg: 5.6, goals: 5, assists: 4, cleanSheets: 4, bonus: 8, ictIndex: 105.6, xG: 4.6, xA: 3.8, ownership: 14.2, minutes: 1215, saves: 0, status: 'fit', gwEvents: '90m, 1A', nextFixtures: [{ opponent: 'LEE', isHome: true, fdr: 2, gw: 16 }, { opponent: 'IPS', isHome: false, fdr: 2, gw: 17 }, { opponent: 'AVL', isHome: true, fdr: 3, gw: 18 }] },
  { id: 28, name: 'Bradley Barcola', webName: 'Barcola', club: 'LIV', position: 'MID', price: 8.4, totalPoints: 79, gwPoints: 8, form: [7, 6, 8, 7, 8], formAvg: 7.2, goals: 4, assists: 4, cleanSheets: 3, bonus: 7, ictIndex: 102.1, xG: 3.9, xA: 3.5, ownership: 10.5, minutes: 1280, saves: 0, status: 'fit', gwEvents: '90m, 1A', nextFixtures: [{ opponent: 'CRY', isHome: true, fdr: 2, gw: 16 }, { opponent: 'HUL', isHome: false, fdr: 3, gw: 17 }, { opponent: 'BRE', isHome: true, fdr: 3, gw: 18 }] },
  { id: 29, name: 'Declan Rice', webName: 'Rice', club: 'ARS', position: 'MID', price: 6.8, totalPoints: 78, gwPoints: 8, form: [6, 3, 9, 2, 8], formAvg: 5.6, goals: 2, assists: 5, cleanSheets: 2, bonus: 10, ictIndex: 114.9, xG: 5.2, xA: 3.7, ownership: 12.1, minutes: 1330, saves: 0, status: 'fit', gwEvents: '90m, 1G, 1 Bonus', nextFixtures: [{ opponent: 'BOU', isHome: false, fdr: 3, gw: 16 }, { opponent: 'BHA', isHome: true, fdr: 3, gw: 17 }, { opponent: 'COV', isHome: false, fdr: 2, gw: 18 }] },
  { id: 30, name: 'Antoine Semenyo', webName: 'Semenyo', club: 'BOU', position: 'MID', price: 5.7, totalPoints: 69, gwPoints: 6, form: [8, 2, 5, 7, 6], formAvg: 5.6, goals: 5, assists: 2, cleanSheets: 3, bonus: 7, ictIndex: 99.4, xG: 4.8, xA: 2.0, ownership: 13.7, minutes: 1270, saves: 0, status: 'fit', gwEvents: '90m, 1G', nextFixtures: [{ opponent: 'HUL', isHome: true, fdr: 2, gw: 16 }, { opponent: 'MUN', isHome: false, fdr: 3, gw: 17 }, { opponent: 'CRY', isHome: true, fdr: 2, gw: 18 }] },
  { id: 31, name: 'Rayan Cherki', webName: 'Cherki', club: 'MCI', position: 'MID', price: 9.2, totalPoints: 59, gwPoints: 5, form: [2, 6, 3, 7, 5], formAvg: 4.6, goals: 3, assists: 3, cleanSheets: 4, bonus: 6, ictIndex: 93.8, xG: 3.5, xA: 3.2, ownership: 11.2, minutes: 940, saves: 0, status: 'doubt', gwEvents: '76m, 1A', nextFixtures: [{ opponent: 'MUN', isHome: true, fdr: 3, gw: 16 }, { opponent: 'AVL', isHome: false, fdr: 4, gw: 17 }, { opponent: 'EVE', isHome: true, fdr: 2, gw: 18 }] },

  // FWD
  { id: 32, name: 'Erling Haaland', webName: 'Haaland', club: 'MCI', position: 'FWD', price: 15.0, totalPoints: 114, gwPoints: 8, form: [5, 2, 9, 6, 8], formAvg: 6.0, goals: 11, assists: 1, cleanSheets: 0, bonus: 17, ictIndex: 158.0, xG: 13.8, xA: 1.4, ownership: 54.6, minutes: 1345, saves: 0, status: 'fit', gwEvents: '90m, 1G, 2 Bonus', nextFixtures: [{ opponent: 'MUN', isHome: true, fdr: 3, gw: 16 }, { opponent: 'AVL', isHome: false, fdr: 4, gw: 17 }, { opponent: 'EVE', isHome: true, fdr: 2, gw: 18 }] },
  { id: 33, name: 'Alexander Isak', webName: 'Isak', club: 'LIV', position: 'FWD', price: 9.2, totalPoints: 94, gwPoints: 9, form: [8, 9, 2, 11, 9], formAvg: 7.8, goals: 7, assists: 4, cleanSheets: 0, bonus: 13, ictIndex: 121.4, xG: 7.9, xA: 2.8, ownership: 32.1, minutes: 1180, saves: 0, status: 'fit', gwEvents: '90m, 1G, 1A', nextFixtures: [{ opponent: 'LEE', isHome: true, fdr: 2, gw: 16 }, { opponent: 'IPS', isHome: false, fdr: 2, gw: 17 }, { opponent: 'AVL', isHome: true, fdr: 3, gw: 18 }] },
  { id: 34, name: 'Nicolas Jackson', webName: 'N.Jackson', club: 'AVL', position: 'FWD', price: 8.4, totalPoints: 88, gwPoints: 8, form: [6, 9, 7, 6, 8], formAvg: 7.2, goals: 6, assists: 1, cleanSheets: 0, bonus: 11, ictIndex: 119.2, xG: 7.4, xA: 3.3, ownership: 27.4, minutes: 1245, saves: 0, status: 'fit', gwEvents: '85m, 1G', nextFixtures: [{ opponent: 'NFO', isHome: false, fdr: 3, gw: 16 }, { opponent: 'MCI', isHome: true, fdr: 4, gw: 17 }, { opponent: 'NEW', isHome: false, fdr: 4, gw: 18 }] },
  { id: 35, name: 'Evanilson', webName: 'Evanilson', club: 'BOU', position: 'FWD', price: 6.6, totalPoints: 92, gwPoints: 7, form: [9, 2, 8, 6, 7], formAvg: 6.4, goals: 10, assists: 1, cleanSheets: 0, bonus: 14, ictIndex: 108.5, xG: 7.6, xA: 0.9, ownership: 24.5, minutes: 1250, saves: 0, status: 'fit', gwEvents: '80m, 1G, 1 Bonus', nextFixtures: [{ opponent: 'AVL', isHome: true, fdr: 3, gw: 16 }, { opponent: 'BRE', isHome: false, fdr: 3, gw: 17 }, { opponent: 'TOT', isHome: true, fdr: 3, gw: 18 }] },
  { id: 36, name: 'Dominic Calvert-Lewin', webName: 'Calvert-Lewin', club: 'LEE', position: 'FWD', price: 7.4, totalPoints: 84, gwPoints: 7, form: [7, 6, 9, 5, 7], formAvg: 6.8, goals: 7, assists: 2, cleanSheets: 0, bonus: 10, ictIndex: 115.6, xG: 8.1, xA: 2.9, ownership: 25.0, minutes: 1190, saves: 0, status: 'fit', gwEvents: '84m, 1G, 1 Bonus', nextFixtures: [{ opponent: 'BRE', isHome: true, fdr: 3, gw: 16 }, { opponent: 'EVE', isHome: false, fdr: 2, gw: 17 }, { opponent: 'FUL', isHome: true, fdr: 2, gw: 18 }] },
  { id: 37, name: 'Thierno Barry', webName: 'Barry', club: 'EVE', position: 'FWD', price: 7.1, totalPoints: 84, gwPoints: 6, form: [12, 5, 2, 9, 6], formAvg: 6.8, goals: 8, assists: 3, cleanSheets: 0, bonus: 12, ictIndex: 119.0, xG: 5.9, xA: 2.6, ownership: 22.8, minutes: 1310, saves: 0, status: 'fit', gwEvents: '90m, 1G', nextFixtures: [{ opponent: 'IPS', isHome: true, fdr: 2, gw: 16 }, { opponent: 'LEE', isHome: false, fdr: 2, gw: 17 }, { opponent: 'MUN', isHome: true, fdr: 3, gw: 18 }] },
  { id: 38, name: 'Oliver McBurnie', webName: 'McBurnie', club: 'HUL', position: 'FWD', price: 6.2, totalPoints: 76, gwPoints: 7, form: [8, 2, 6, 9, 7], formAvg: 6.4, goals: 8, assists: 2, cleanSheets: 0, bonus: 9, ictIndex: 94.3, xG: 6.4, xA: 1.5, ownership: 16.4, minutes: 1020, saves: 0, status: 'fit', gwEvents: '86m, 1G, 1 Bonus', nextFixtures: [{ opponent: 'CHE', isHome: false, fdr: 4, gw: 16 }, { opponent: 'NFO', isHome: true, fdr: 3, gw: 17 }, { opponent: 'BHA', isHome: false, fdr: 3, gw: 18 }] },
  { id: 39, name: 'Kai Havertz', webName: 'Havertz', club: 'ARS', position: 'FWD', price: 7.9, totalPoints: 71, gwPoints: 5, form: [2, 6, 7, 2, 5], formAvg: 4.4, goals: 6, assists: 3, cleanSheets: 0, bonus: 7, ictIndex: 96.7, xG: 6.5, xA: 2.2, ownership: 14.0, minutes: 1220, saves: 0, status: 'fit', gwEvents: '90m, 1A', nextFixtures: [{ opponent: 'EVE', isHome: true, fdr: 2, gw: 16 }, { opponent: 'CRY', isHome: false, fdr: 3, gw: 17 }, { opponent: 'IPS', isHome: true, fdr: 1, gw: 18 }] },
  { id: 40, name: 'Joao Pedro', webName: 'Joao Pedro', club: 'CHE', position: 'FWD', price: 5.8, totalPoints: 62, gwPoints: 6, form: [9, 7, 2, 2, 6], formAvg: 5.2, goals: 5, assists: 3, cleanSheets: 0, bonus: 7, ictIndex: 82.0, xG: 4.4, xA: 2.5, ownership: 17.5, minutes: 840, saves: 0, status: 'fit', gwEvents: '88m, 1G', nextFixtures: [{ opponent: 'CRY', isHome: true, fdr: 2, gw: 16 }, { opponent: 'HUL', isHome: false, fdr: 3, gw: 17 }, { opponent: 'BRE', isHome: true, fdr: 3, gw: 18 }] },
  { id: 41, name: 'Liam Delap', webName: 'Delap', club: 'IPS', position: 'FWD', price: 5.6, totalPoints: 63, gwPoints: 5, form: [6, 2, 7, 2, 5], formAvg: 4.4, goals: 6, assists: 1, cleanSheets: 0, bonus: 8, ictIndex: 79.1, xG: 5.1, xA: 1.0, ownership: 9.2, minutes: 1210, saves: 0, status: 'fit', gwEvents: '90m, 1G', nextFixtures: [{ opponent: 'SUN', isHome: false, fdr: 2, gw: 16 }, { opponent: 'NEW', isHome: true, fdr: 4, gw: 17 }, { opponent: 'ARS', isHome: false, fdr: 5, gw: 18 }] },
  { id: 42, name: 'Dominic Solanke', webName: 'Solanke', club: 'TOT', position: 'FWD', price: 7.5, totalPoints: 68, gwPoints: 6, form: [2, 7, 5, 6, 6], formAvg: 5.2, goals: 6, assists: 3, cleanSheets: 0, bonus: 7, ictIndex: 91.5, xG: 6.1, xA: 2.3, ownership: 13.8, minutes: 1120, saves: 0, status: 'fit', gwEvents: '90m, 1G', nextFixtures: [{ opponent: 'COV', isHome: false, fdr: 2, gw: 16 }, { opponent: 'LIV', isHome: true, fdr: 5, gw: 17 }, { opponent: 'NFO', isHome: false, fdr: 3, gw: 18 }] },
];

let FIXTURES_DATA: FixtureMatch[] = [
  // GW 14 (Completed)
  { id: 'gw14-1', gw: 14, homeClub: 'ARS', awayClub: 'MUN', homeScore: 2, awayScore: 0, kickoff: 'GW14 FT', status: 'completed', homeFdr: 3, awayFdr: 5, events: ['Timber 54\'', 'Saliba 73\'', 'Bonus: Saliba (3), Saka (2)'] },
  { id: 'gw14-2', gw: 14, homeClub: 'NEW', awayClub: 'LIV', homeScore: 3, awayScore: 3, kickoff: 'GW14 FT', status: 'completed', homeFdr: 4, awayFdr: 4, events: ['Isak 35\'', 'Wirtz 68\', Isak 83\'', 'Bonus: Isak (3), Wirtz (2)'] },
  { id: 'gw14-3', gw: 14, homeClub: 'COV', awayClub: 'CHE', homeScore: 1, awayScore: 5, kickoff: 'GW14 FT', status: 'completed', homeFdr: 4, awayFdr: 1, events: ['Palmer 22\', 76\'', 'N.Jackson 34\'', 'Bonus: Palmer (3)'] },
  { id: 'gw14-4', gw: 14, homeClub: 'MCI', awayClub: 'NFO', homeScore: 3, awayScore: 0, kickoff: 'GW14 FT', status: 'completed', homeFdr: 2, awayFdr: 5, events: ['De Bruyne 31\'', 'Haaland 57\'', 'Bonus: Gvardiol (2)'] },

  // GW 15 (Current Active / Live)
  { id: 'gw15-1', gw: 15, homeClub: 'EVE', awayClub: 'LIV', homeScore: 1, awayScore: 3, kickoff: 'FT (GW15)', status: 'completed', homeFdr: 5, awayFdr: 2, events: ['Isak 18\' (A: Wirtz), 79\'', 'Van Dijk CS?', 'Bonus: Isak (3), Wirtz (1)'] },
  { id: 'gw15-2', gw: 15, homeClub: 'FUL', awayClub: 'ARS', homeScore: 1, awayScore: 1, kickoff: 'FT (GW15)', status: 'completed', homeFdr: 4, awayFdr: 2, events: ['Robinson (A)', 'Saliba 52\'', 'Saka 67\'', 'Bonus: Saliba (1), Saka (1)'] },
  { id: 'gw15-3', gw: 15, homeClub: 'TOT', awayClub: 'CHE', homeScore: 2, awayScore: 3, kickoff: 'LIVE 84\'', status: 'live', homeFdr: 4, awayFdr: 3, events: ['Son 11\'', 'Palmer 61\' (P)', 'N.Jackson 74\'', 'Solanke 81\''] },
  { id: 'gw15-4', gw: 15, homeClub: 'BRE', awayClub: 'NEW', homeScore: 2, awayScore: 2, kickoff: 'LIVE 78\'', status: 'live', homeFdr: 3, awayFdr: 3, events: ['Mbeumo 8\'', 'Isak 11\'', 'Wissa 43\''] },
  { id: 'gw15-5', gw: 15, homeClub: 'CRY', awayClub: 'MCI', homeScore: 1, awayScore: 2, kickoff: 'FT (GW15)', status: 'completed', homeFdr: 4, awayFdr: 2, events: ['Haaland 30\'', 'Gvardiol 68\'', 'Bonus: Haaland (2), Gvardiol (2)'] },
  { id: 'gw15-6', gw: 15, homeClub: 'AVL', awayClub: 'COV', homeScore: 1, awayScore: 0, kickoff: 'FT (GW15)', status: 'completed', homeFdr: 1, awayFdr: 4, events: ['N.Jackson 41\''] },
  { id: 'gw15-7', gw: 15, homeClub: 'MUN', awayClub: 'NFO', homeScore: 2, awayScore: 2, kickoff: 'FT (GW15)', status: 'completed', homeFdr: 3, awayFdr: 3, events: ['B.Fernandes 61\'', 'Wood 54\''] },
  { id: 'gw15-8', gw: 15, homeClub: 'TOT', awayClub: 'ARS', kickoff: 'Sun 19:30', status: 'upcoming', homeFdr: 4, awayFdr: 3, events: ['North London Derby • Dec 6, 2026'] },

  // GW 16 (Upcoming)
  { id: 'gw16-1', gw: 16, homeClub: 'ARS', awayClub: 'EVE', kickoff: 'Sat 15:00', status: 'upcoming', homeFdr: 2, awayFdr: 5 },
  { id: 'gw16-2', gw: 16, homeClub: 'LIV', awayClub: 'FUL', kickoff: 'Sat 15:00', status: 'upcoming', homeFdr: 2, awayFdr: 5 },
  { id: 'gw16-3', gw: 16, homeClub: 'MCI', awayClub: 'MUN', kickoff: 'Sun 16:30', status: 'upcoming', homeFdr: 3, awayFdr: 4 },
  { id: 'gw16-4', gw: 16, homeClub: 'CHE', awayClub: 'BRE', kickoff: 'Sun 19:00', status: 'upcoming', homeFdr: 3, awayFdr: 4 },
  { id: 'gw16-5', gw: 16, homeClub: 'NEW', awayClub: 'LEE', kickoff: 'Sat 15:00', status: 'upcoming', homeFdr: 2, awayFdr: 4 },
  { id: 'gw16-6', gw: 16, homeClub: 'NFO', awayClub: 'AVL', kickoff: 'Sat 17:30', status: 'upcoming', homeFdr: 3, awayFdr: 3 },
  { id: 'gw16-7', gw: 16, homeClub: 'COV', awayClub: 'TOT', kickoff: 'Sun 19:00', status: 'upcoming', homeFdr: 4, awayFdr: 2 },
  { id: 'gw16-8', gw: 16, homeClub: 'SUN', awayClub: 'IPS', kickoff: 'Sat 15:00', status: 'upcoming', homeFdr: 2, awayFdr: 2 },
];

const GW_HISTORY_CHART = [
  { gw: 'GW1', user: 78, avg: 57, rank: 1420000 },
  { gw: 'GW2', user: 92, avg: 64, rank: 890000 },
  { gw: 'GW3', user: 84, avg: 61, rank: 640000 },
  { gw: 'GW4', user: 101, avg: 59, rank: 380000 },
  { gw: 'GW5', user: 76, avg: 63, rank: 345000 },
  { gw: 'GW6', user: 95, avg: 58, rank: 215000 },
  { gw: 'GW7', user: 88, avg: 60, rank: 178000 },
  { gw: 'GW8', user: 106, avg: 62, rank: 98000 },
  { gw: 'GW9', user: 81, avg: 55, rank: 89400 },
  { gw: 'GW10', user: 97, avg: 64, rank: 64200 },
  { gw: 'GW11', user: 91, avg: 59, rank: 52100 },
  { gw: 'GW12', user: 112, avg: 66, rank: 31400 },
  { gw: 'GW13', user: 89, avg: 61, rank: 29800 },
  { gw: 'GW14', user: 104, avg: 68, rank: 21450 },
  { gw: 'GW15', user: 131, avg: 74, rank: 14820 },
];

const INITIAL_GROUPS: FTPLGroup[] = [
  { id: 'grp-1', number: 1, color: '#00FF87', colorName: 'Electric Mint', memberIds: [33, 20, 21] }, // Isak(LIV), Palmer(CHE), Saka(ARS)
  { id: 'grp-2', number: 2, color: '#04F5FF', colorName: 'Neon Cyan', memberIds: [19, 32, 34] },     // Wirtz(LIV), Haaland(MCI), N.Jackson(AVL)
  { id: 'grp-3', number: 3, color: '#FFD700', colorName: 'Championship Gold', memberIds: [1, 7, 8] }, // Raya(ARS), Van Dijk(LIV), Gvardiol(MCI)
  { id: 'grp-4', number: 4, color: '#FF5E99', colorName: 'Crimson Rose', memberIds: [9, 22, 10] },  // Gabriel(ARS), Mbeumo(MUN), Vuskovic(BHA)
  { id: 'grp-5', number: 5, color: '#A78BFA', colorName: 'Royal Violet', memberIds: [2, 11, 23] },  // Kelleher(BRE), Robinson(FUL), Rogers(CHE)
];

const INITIAL_STARTERS = [1, 7, 8, 9, 19, 20, 21, 22, 32, 33, 34]; // 1 GKP, 3 DEF, 4 MID, 3 FWD (3-4-3)
const INITIAL_BENCH = [2, 10, 11, 23]; // 1 GKP, 2 DEF, 1 MID

const INITIAL_LEAGUES: League[] = [
  {
    id: 'global',
    name: 'FTPL Global Championship',
    type: 'global',
    entries: [
      { rank: 1, prevRank: 2, teamName: 'Thames Tacticians', username: '@tactician_uk', activeGwPoints: 138, completedGwPoints: 112, totalPoints: 1512, captainGroupGrade: 'S' },
      { rank: 2, prevRank: 1, teamName: 'Nairobi Strikers', username: '@kamau_xi', activeGwPoints: 124, completedGwPoints: 119, totalPoints: 1498, captainGroupGrade: 'S' },
      { rank: 3, prevRank: 5, teamName: 'Expected Goals FC', username: '@xg_wizard', activeGwPoints: 134, completedGwPoints: 101, totalPoints: 1485, captainGroupGrade: 'S' },
      { rank: 4, prevRank: 3, teamName: 'Pep Roulette Survivors', username: '@bald_fraud', activeGwPoints: 118, completedGwPoints: 108, totalPoints: 1471, captainGroupGrade: 'A' },
      { rank: 5, prevRank: 6, teamName: 'Murang\'a Meteors', username: '@karanja_fc', activeGwPoints: 131, completedGwPoints: 104, totalPoints: 1468, isUser: true, captainGroupGrade: 'S' },
      { rank: 6, prevRank: 4, teamName: 'Saka Punch FC', username: '@north_london', activeGwPoints: 115, completedGwPoints: 109, totalPoints: 1455, captainGroupGrade: 'A' },
      { rank: 7, prevRank: 9, teamName: 'Merseyside Synergy', username: '@kop_groups', activeGwPoints: 129, completedGwPoints: 96, totalPoints: 1442, captainGroupGrade: 'S' },
    ],
  },
  {
    id: 'priv-1',
    name: 'Mount Kenya Elites',
    type: 'private',
    code: 'MTK-2026',
    entries: [
      { rank: 1, prevRank: 1, teamName: 'Murang\'a Meteors', username: '@karanja_fc', activeGwPoints: 131, completedGwPoints: 104, totalPoints: 1468, isUser: true, captainGroupGrade: 'S' },
      { rank: 2, prevRank: 3, teamName: 'Nyeri United', username: '@njoroge_99', activeGwPoints: 121, completedGwPoints: 98, totalPoints: 1422, captainGroupGrade: 'A' },
      { rank: 3, prevRank: 2, teamName: 'Thika Hurricanes', username: '@wanjiku_ftpl', activeGwPoints: 112, completedGwPoints: 107, totalPoints: 1419, captainGroupGrade: 'A' },
      { rank: 4, prevRank: 4, teamName: 'Eldoret Marathoners', username: '@kiprop_xi', activeGwPoints: 108, completedGwPoints: 94, totalPoints: 1384, captainGroupGrade: 'B' },
    ],
  },
  {
    id: 'pub-1',
    name: 'East Africa FTPL Cup',
    type: 'public',
    entries: [
      { rank: 1, prevRank: 1, teamName: 'Nairobi Strikers', username: '@kamau_xi', activeGwPoints: 124, completedGwPoints: 119, totalPoints: 1498, captainGroupGrade: 'S' },
      { rank: 2, prevRank: 4, teamName: 'Murang\'a Meteors', username: '@karanja_fc', activeGwPoints: 131, completedGwPoints: 104, totalPoints: 1468, isUser: true, captainGroupGrade: 'S' },
      { rank: 3, prevRank: 2, teamName: 'Kampala Cranes XI', username: '@okello_fc', activeGwPoints: 116, completedGwPoints: 105, totalPoints: 1441, captainGroupGrade: 'A' },
      { rank: 4, prevRank: 3, teamName: 'Dar Stars', username: '@juma_goals', activeGwPoints: 109, completedGwPoints: 102, totalPoints: 1410, captainGroupGrade: 'B' },
    ],
  },
];

const HALL_OF_FAME = [
  { season: '2025/26', champion: '@tactician_uk', teamName: 'Thames Tacticians', points: 3142, bestGroup: 'Wirtz + Palmer + Saka (Avg Grade A+)', country: 'England' },
  { season: '2024/25', champion: '@kamau_xi', teamName: 'Nairobi Strikers', points: 3089, bestGroup: 'Haaland + Isak + Son (Avg Grade S)', country: 'Kenya' },
  { season: '2023/24', champion: '@xg_wizard', teamName: 'Expected Goals FC', points: 2994, bestGroup: 'Palmer + Foden + Gordon (Avg Grade A)', country: 'Norway' },
  { season: '2022/23', champion: '@nordic_press', teamName: 'Oslo Athletic', points: 2961, bestGroup: 'Haaland + Kane + Trippier (Avg Grade S)', country: 'Norway' },
];

// ============================================================================
// GROUP SCORING ENGINE & VALIDATION HELPERS
// ============================================================================

function getGroupGrade(avgPoints: number): { grade: GroupGrade; multiplier: number; label: string; colorClass: string } {
  if (avgPoints >= 9.0) return { grade: 'S', multiplier: 1.35, label: 'Elite Synergy (+35%)', colorClass: 'bg-amber-400 text-[#240028]' };
  if (avgPoints >= 7.0) return { grade: 'A', multiplier: 1.20, label: 'Clinical Form (+20%)', colorClass: 'bg-[#00FF87] text-[#240028]' };
  if (avgPoints >= 5.0) return { grade: 'B', multiplier: 1.10, label: 'Solid Unit (+10%)', colorClass: 'bg-[#04F5FF] text-[#240028]' };
  if (avgPoints >= 3.5) return { grade: 'C', multiplier: 1.00, label: 'Standard (1.00x)', colorClass: 'bg-slate-200 text-slate-800' };
  return { grade: 'D', multiplier: 0.85, label: 'Below Par (-15%)', colorClass: 'bg-[#E90052] text-white' };
}

interface ComputedGroupScore {
  group: FTPLGroup;
  members: Player[];
  rawPoints: number;
  avgPoints: number;
  grade: GroupGrade;
  multiplier: number;
  gradeLabel: string;
  gradeColorClass: string;
  gradedPoints: number;
  isCaptain: boolean;
  isViceCaptain: boolean;
  captainBonusApplied: number;
  individualCaptainBonusApplied: number;
  vcActivated: boolean;
  finalPoints: number;
  hasDuplicateClub: boolean;
}

function computeAllGroupScores(
  groups: FTPLGroup[],
  playersMap: Record<number, Player>,
  captainGroupId: string,
  viceCaptainGroupId: string,
  effectiveIndividualCaptainId: number | null,
  simulateCaptainDnp: boolean
): ComputedGroupScore[] {
  const capGroup = groups.find((g) => g.id === captainGroupId);
  const capRaw = capGroup
    ? simulateCaptainDnp
      ? 0
      : capGroup.memberIds.reduce((sum, id) => sum + (playersMap[id]?.gwPoints ?? 0), 0)
    : 0;
  const captainDidNotPlay = simulateCaptainDnp || capRaw === 0;

  return groups.map((group) => {
    const members = group.memberIds.map((id) => playersMap[id]).filter(Boolean);
    const isCaptain = group.id === captainGroupId;
    const isViceCaptain = group.id === viceCaptainGroupId;

    const baseRawPoints =
      isCaptain && simulateCaptainDnp
        ? 0
        : members.reduce((sum, p) => sum + p.gwPoints, 0);
    // Apply FPL captaincy once to the player's group before FTPL grading.
    // The separate FTPL group-captain bonus remains post-grading below.
    const captainMember = effectiveIndividualCaptainId === null
      ? undefined
      : members.find((player) => player.id === effectiveIndividualCaptainId);
    const individualCaptainBonusApplied = isCaptain && simulateCaptainDnp
      ? 0
      : captainMember
        ? getIndividualCaptainBonus(captainMember.id, effectiveIndividualCaptainId, captainMember.gwPoints)
        : 0;
    const rawPoints = baseRawPoints + individualCaptainBonusApplied;
    const avgPoints = members.length > 0 ? rawPoints / members.length : 0;
    const gradeInfo = getGroupGrade(avgPoints);
    const gradedPoints = Math.round(rawPoints * gradeInfo.multiplier);

    let captainBonusApplied = 0;
    let vcActivated = false;

    if (isCaptain && !captainDidNotPlay) {
      // Common small multiplier (0.25x) based on captain group's raw pre-grading points, applied AFTER grading
      captainBonusApplied = Math.round(rawPoints * 0.25);
    } else if (isViceCaptain && captainDidNotPlay) {
      captainBonusApplied = Math.round(rawPoints * 0.25);
      vcActivated = true;
    }

    const clubs = members.map((m) => m.club);
    const hasDuplicateClub = new Set(clubs).size !== clubs.length;

    return {
      group,
      members,
      rawPoints,
      avgPoints,
      grade: gradeInfo.grade,
      multiplier: gradeInfo.multiplier,
      gradeLabel: gradeInfo.label,
      gradeColorClass: gradeInfo.colorClass,
      gradedPoints,
      isCaptain,
      isViceCaptain,
      captainBonusApplied,
      individualCaptainBonusApplied,
      vcActivated,
      finalPoints: gradedPoints + captainBonusApplied,
      hasDuplicateClub,
    };
  });
}

function findLowestAvailableGroupNumber(groups: FTPLGroup[]): number {
  const used = new Set(groups.map((g) => g.number));
  let n = 1;
  while (used.has(n)) n++;
  return n;
}

function getFormationCounts(formation: Formation): { DEF: number; MID: number; FWD: number } {
  const [d, m, f] = formation.split('-').map(Number);
  return { DEF: d, MID: m, FWD: f };
}

function getFdrBadgeClass(fdr: 1 | 2 | 3 | 4 | 5): string {
  switch (fdr) {
    case 1: return 'bg-emerald-600 text-white';
    case 2: return 'bg-[#00FF87] text-[#240028]';
    case 3: return 'bg-slate-200 text-slate-800';
    case 4: return 'bg-[#FF5E99] text-white';
    case 5: return 'bg-[#80072D] text-white';
  }
}

// ============================================================================
// CUSTOM SVG COMPONENTS (FTPL Logo, Club Jerseys, Team Badge Builder)
// ============================================================================

const FTPLLogo: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div className="flex items-center gap-2.5 select-none">
    <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-[#00FF87] via-[#04F5FF] to-[#37003C] p-[2px] shadow-lg shadow-[#00FF87]/20">
      <div className="w-full h-full bg-[#240028] rounded-[10px] flex items-center justify-center">
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path
            d="M18 3L31 8.5V18.5C31 25.8 25.4 31.3 18 33.5C10.6 31.3 5 25.8 5 18.5V8.5L18 3Z"
            stroke="#00FF87"
            strokeWidth="2.4"
            fill="#37003C"
          />
          <path d="M12 13H24M12 18H21M12 13V25" stroke="#04F5FF" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="23" cy="22" r="2.6" fill="#00FF87" />
        </svg>
      </div>
    </div>
    {!compact && (
      <div className="leading-none">
        <div className="flex items-center gap-1.5">
          <span className="text-xl font-black tracking-tight text-white">FTPL</span>
          <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#00FF87] text-[#240028]">
            26/27
          </span>
        </div>
        <p className="text-[10px] font-medium text-purple-200/80 tracking-wider uppercase mt-0.5">
          Fantasy Team Premier League
        </p>
      </div>
    )}
  </div>
);

const ClubKitSVG: React.FC<{ clubCode: string; isGK?: boolean; size?: number }> = ({
  clubCode,
  isGK = false,
  size = 46,
}) => {
  const club = CLUBS[clubCode] || CLUBS.ARS;
  const bodyColor = isGK ? club.gkColor : club.primary;
  const trimColor = isGK ? '#FFFFFF' : club.secondary;
  const uid = `kit-${clubCode}-${isGK ? 'gk' : 'out'}-${size}`;

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className="drop-shadow-md">
      <defs>
        <clipPath id={uid}>
          <path d="M20 10L8 18L13 30L19 27V54H45V27L51 30L56 18L44 10C41 14 23 14 20 10Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid})`}>
        <rect x="6" y="8" width="52" height="48" fill={bodyColor} />
        {!isGK && club.pattern === 'stripes' && (
          <>
            <rect x="19" y="8" width="5" height="48" fill={trimColor} />
            <rect x="29.5" y="8" width="5" height="48" fill={trimColor} />
            <rect x="40" y="8" width="5" height="48" fill={trimColor} />
          </>
        )}
        {!isGK && club.pattern === 'sleeves' && (
          <>
            <rect x="6" y="8" width="14" height="24" fill={trimColor} />
            <rect x="44" y="8" width="14" height="24" fill={trimColor} />
          </>
        )}
        {!isGK && club.pattern === 'sash' && (
          <path d="M14 10L48 54H38L8 16Z" fill={trimColor} opacity="0.85" />
        )}
        {/* Subtle shading */}
        <path d="M32 10H56V54H32V10Z" fill="#000000" opacity="0.09" />
      </g>
      {/* Collar & Outline */}
      <path
        d="M20 10L8 18L13 30L19 27V54H45V27L51 30L56 18L44 10C41 14 23 14 20 10Z"
        stroke="rgba(15,23,42,0.35)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M22 10C25 15 39 15 42 10" stroke={trimColor} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
};

const TeamBadgeSVG: React.FC<{ profile: UserProfile; size?: number }> = ({ profile, size = 64 }) => {
  const { badgeShape, badgeEmblem, badgePrimary, badgeSecondary } = profile;

  const renderShape = () => {
    switch (badgeShape) {
      case 'hexagon':
        return <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill={badgePrimary} stroke={badgeSecondary} strokeWidth="3.5" />;
      case 'circle':
        return <circle cx="32" cy="32" r="27" fill={badgePrimary} stroke={badgeSecondary} strokeWidth="3.5" />;
      case 'diamond':
        return <polygon points="32,4 60,32 32,60 4,32" fill={badgePrimary} stroke={badgeSecondary} strokeWidth="3.5" />;
      default:
        return (
          <path
            d="M32 5L54 13V30C54 44 44 54 32 59C20 54 10 44 10 30V13L32 5Z"
            fill={badgePrimary}
            stroke={badgeSecondary}
            strokeWidth="3.5"
          />
        );
    }
  };

  const renderEmblem = () => {
    switch (badgeEmblem) {
      case 'crown':
        return <path d="M20 40L18 25L26 31L32 20L38 31L46 25L44 40H20Z" fill={badgeSecondary} />;
      case 'bolt':
        return <path d="M35 17L22 34H31L28 47L42 29H33L35 17Z" fill={badgeSecondary} />;
      case 'star':
        return <polygon points="32,17 36,27 47,27 38,34 41,45 32,38 23,45 26,34 17,27 28,27" fill={badgeSecondary} />;
      case 'target':
        return (
          <>
            <circle cx="32" cy="32" r="12" stroke={badgeSecondary} strokeWidth="3" fill="none" />
            <circle cx="32" cy="32" r="5" fill={badgeSecondary} />
          </>
        );
      case 'flame':
        return <path d="M33 16C33 16 42 24 42 33C42 39 37.5 44 32 44C26.5 44 22 39 22 33C22 27 26 23 26 23C26 23 27 28 30 28C29 22 33 16 33 16Z" fill={badgeSecondary} />;
      default:
        return <path d="M32 18L43 23V33C43 40 38 45 32 47C26 45 21 40 21 33V23L32 18Z" fill={badgeSecondary} />;
    }
  };

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="drop-shadow-lg shrink-0">
      {renderShape()}
      {renderEmblem()}
    </svg>
  );
};

// ============================================================================
// MAIN APPLICATION
// ============================================================================

export default function App() {
  // Navigation & UI State
  const [activeTab, setActiveTab] = useState<NavSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [inspectedPlayerId, setInspectedPlayerId] = useState<number | null>(null);
  const [livePlayers, setLivePlayers] = useState<Player[]>(() => {
    try {
      const saved = localStorage.getItem('ftpl_fpl_players_v2');
      return saved ? JSON.parse(saved) as Player[] : PLAYERS;
    } catch { return PLAYERS; }
  });
  const [liveStandings, setLiveStandings] = useState<FplStanding[]>([]);
  const [nextDeadline, setNextDeadline] = useState<string | null>(null);
  const [deadlineGameweek, setDeadlineGameweek] = useState<number | null>(null);
  const [fplStatus, setFplStatus] = useState<'loading' | 'live' | 'stale' | 'error'>('loading');
  const [fplUpdatedAt, setFplUpdatedAt] = useState<string | null>(null);
  const [currentFplGameweek, setCurrentFplGameweek] = useState<number | null>(null);
  const [currentFplGameweekFinished, setCurrentFplGameweekFinished] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const payload: FplPayload = await fetchFplData();
        if (!active) return;
        const mapped = mapFplPlayers(payload, PLAYERS);
        if (mapped.length) {
          setLivePlayers(mapped as Player[]);
          try { localStorage.setItem('ftpl_fpl_players_v2', JSON.stringify(mapped)); } catch {}
        }
        setCurrentFplGameweek(payload.currentGameweek?.id ?? null);
        setCurrentFplGameweekFinished(payload.currentGameweek?.finished ?? false);
        setLiveStandings(buildPremierLeagueStandings(payload));
        if (payload.currentGameweek?.id) {
          setSelectedFixtureGw((previous) => previous || payload.currentGameweek!.id);
          setPointsGwSelector((previous) => previous || payload.currentGameweek!.id);
        }
        const deadlineEvent = payload.gameweeks.find((event: any) => event.is_next)
          || payload.currentGameweek;
        const deadlineTime = deadlineEvent?.deadline_time || null;
        setNextDeadline(deadlineTime);
        setDeadlineGameweek(deadlineEvent?.id ?? null);
        if (deadlineTime) {
          const remaining = Math.max(0, new Date(deadlineTime).getTime() - Date.now());
          const totalSeconds = Math.floor(remaining / 1000);
          setCountdown({
            days: Math.floor(totalSeconds / 86400),
            hours: Math.floor((totalSeconds % 86400) / 3600),
            mins: Math.floor((totalSeconds % 3600) / 60),
            secs: totalSeconds % 60,
          });
        }
        setFplUpdatedAt(payload.fetchedAt);
        setFplStatus(payload.stale ? 'stale' : 'live');
        payload.teams?.forEach((team) => {
          const key = team.short_name;
          if (!CLUBS[key]) CLUBS[key] = { code: key, name: team.name, shortName: key, primary: '#37003C', secondary: '#FFFFFF', pattern: 'solid', gkColor: '#00FF87' };
          else CLUBS[key] = { ...CLUBS[key], name: team.name, shortName: key };
        });
        if (payload.fixtures?.length) {
          const teamById = new Map(payload.teams.map((team) => [team.id, team.short_name]));
          FIXTURES_DATA = payload.fixtures.map((fixture) => ({
            id: String(fixture.id), gw: fixture.event || 0,
            homeClub: teamById.get(fixture.team_h) || String(fixture.team_h),
            awayClub: teamById.get(fixture.team_a) || String(fixture.team_a),
            homeScore: fixture.team_h_score ?? undefined, awayScore: fixture.team_a_score ?? undefined,
            kickoff: fixture.kickoff_time ? new Date(fixture.kickoff_time).toLocaleString() : 'To be confirmed',
            status: (fixture.finished ? 'completed' : fixture.started ? 'live' : 'upcoming') as FixtureMatch['status'],
            homeFdr: fixture.team_h_difficulty as 1 | 2 | 3 | 4 | 5,
            awayFdr: fixture.team_a_difficulty as 1 | 2 | 3 | 4 | 5,
          }));
        }
      } catch {
        if (!active) return;
        setFplStatus((previous) => previous === 'live' || previous === 'stale' ? 'stale' : 'error');
        try {
          const saved = localStorage.getItem('ftpl_fpl_players_v2');
          if (saved) setLivePlayers(JSON.parse(saved) as Player[]);
        } catch {}
      }
    };
    refresh();
    const interval = window.setInterval(refresh, 5 * 60 * 1000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);


  // Core Game State (Persisted to localStorage safely)
  const [starters, setStarters] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('ftpl_starters_v1');
      return saved ? JSON.parse(saved) : INITIAL_STARTERS;
    } catch {
      return INITIAL_STARTERS;
    }
  });

  const [bench, setBench] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('ftpl_bench_v1');
      return saved ? JSON.parse(saved) : INITIAL_BENCH;
    } catch {
      return INITIAL_BENCH;
    }
  });

  const [formation, setFormation] = useState<Formation>('3-4-3');

  // FTPL Groups State
  const [groups, setGroups] = useState<FTPLGroup[]>(() => {
    try {
      const saved = localStorage.getItem('ftpl_groups_v1');
      return saved ? JSON.parse(saved) : INITIAL_GROUPS;
    } catch {
      return INITIAL_GROUPS;
    }
  });
  const [captainGroupId, setCaptainGroupId] = useState<string>('grp-1');
  const [viceCaptainGroupId, setViceCaptainGroupId] = useState<string>('grp-2');
  const [simulateCaptainDnp, setSimulateCaptainDnp] = useState<boolean>(false);

  // Group Re-organizer State
  const [groupBuilderMode, setGroupBuilderMode] = useState<boolean>(false);
  const [selectedForNewGroup, setSelectedForNewGroup] = useState<number[]>([]);

  // My Team Interactive State
  const [subSourceId, setSubSourceId] = useState<number | null>(null);
  const [teamViewMode, setTeamViewMode] = useState<'pitch' | 'list'>('pitch');

  // Transfers State
  const [budget, setBudget] = useState<number>(1.8);
  const [freeTransfers, setFreeTransfers] = useState<number>(2);
  const [transferOutId, setTransferOutId] = useState<number | null>(10); // Default selected Ait-Nouri for easy demo
  const [transferSearch, setTransferSearch] = useState<string>('');
  const [transferClubFilter, setTransferClubFilter] = useState<string>('ALL');
  const [transferPosFilter, setTransferPosFilter] = useState<Position | 'ALL'>('ALL');
  const [transferSort, setTransferSort] = useState<'totalPoints' | 'price' | 'formAvg' | 'gwPoints' | 'ownership'>('totalPoints');
  const [transferHistory, setTransferHistory] = useState<TransferRecord[]>([
    { id: 'tr-1', gw: 15, outPlayerId: 14, inPlayerId: 9, groupNumber: 4, priceDiff: 0.7, timestamp: 'GW15 • Fri 18:10' },
    { id: 'tr-2', gw: 14, outPlayerId: 39, inPlayerId: 33, groupNumber: 1, priceDiff: 1.0, timestamp: 'GW14 • Thu 21:45' },
  ]);

  // Leagues State
  const [leagues, setLeagues] = useState<League[]>(INITIAL_LEAGUES);
  const [activeLeagueId, setActiveLeagueId] = useState<string>('global');
  const [gwStatusMode, setGwStatusMode] = useState<'active' | 'completed'>('active');
  const [showCreateLeagueModal, setShowCreateLeagueModal] = useState<boolean>(false);
  const [newLeagueName, setNewLeagueName] = useState<string>('');
  const [joinLeagueCode, setJoinLeagueCode] = useState<string>('');

  // Fixtures & Points & Stats State
  const [selectedFixtureGw, setSelectedFixtureGw] = useState<number>(0);
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [statsPosFilter, setStatsPosFilter] = useState<Position | 'ALL'>('ALL');
  const [statsClubFilter, setStatsClubFilter] = useState<string>('ALL');
  const [statsSort, setStatsSort] = useState<'totalPoints' | 'formAvg' | 'goals' | 'assists' | 'ictIndex' | 'price'>('totalPoints');
  const [pointsGwSelector, setPointsGwSelector] = useState<number>(0);

  // Profile State (with Season Cooldown)
  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('ftpl_profile_v1');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      username: '@karanja_fc',
      teamName: "Murang'a Meteors",
      managerName: 'Kelvin Karanja',
      region: 'Kenya',
      favoriteClub: 'ARS',
      badgeShape: 'shield',
      badgeEmblem: 'bolt',
      badgePrimary: '#37003C',
      badgeSecondary: '#00FF87',
      seasonCustomised: false,
      lastCustomisedDate: null,
    };
  });
  const [draftProfile, setDraftProfile] = useState<UserProfile>(profile);

  // Individual captaincy is stored separately per manager username. Profile is
  // initialized synchronously above, so saved selections are restored before
  // any effects or live-data refreshes can run.
  const [captainPlayerId, setCaptainPlayerId] = useState<number>(() =>
    loadCaptaincySelection(localStorage, profile.username, { captainPlayerId: 19, viceCaptainPlayerId: 21 }).captainPlayerId
  );
  const [viceCaptainPlayerId, setViceCaptainPlayerId] = useState<number>(() =>
    loadCaptaincySelection(localStorage, profile.username, { captainPlayerId: 19, viceCaptainPlayerId: 21 }).viceCaptainPlayerId
  );

  useEffect(() => {
    saveCaptaincySelection(localStorage, profile.username, { captainPlayerId, viceCaptainPlayerId });
  }, [profile.username, captainPlayerId, viceCaptainPlayerId]);

  // Persist synchronously from the user action as well as the state effect.
  // This ensures a reload immediately after a selection cannot lose the change.
  const updateCaptaincySelection = (selection: { captainPlayerId: number; viceCaptainPlayerId: number }) => {
    saveCaptaincySelection(localStorage, profile.username, selection);
    setCaptainPlayerId(selection.captainPlayerId);
    setViceCaptainPlayerId(selection.viceCaptainPlayerId);
  };

  // Live Deadline Countdown State (official FPL deadline)
  const [countdown, setCountdown] = useState({ days: 2, hours: 18, mins: 42, secs: 15 });

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev.secs > 0) return { ...prev, secs: prev.secs - 1 };
        if (prev.mins > 0) return { ...prev, mins: prev.mins - 1, secs: 59 };
        if (prev.hours > 0) return { ...prev, hours: prev.hours - 1, mins: 59, secs: 59 };
        if (prev.days > 0) return { ...prev, days: prev.days - 1, hours: 23, mins: 59, secs: 59 };
        return prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Migrate legacy FPL IDs used by the earlier live-data build to stable FTPL IDs.
  // Demo IDs (1–42) are intentionally preserved because existing squads/groups use them.
  useEffect(() => {
    if (fplStatus !== 'live' && fplStatus !== 'stale') return;
    try {
      const legacyRaw = localStorage.getItem('ftpl_fpl_players_v1');
      if (!legacyRaw) return;
      const legacyPlayers = JSON.parse(legacyRaw) as Array<{ id: number }>;
      const stableIdByFplId = new Map(livePlayers.filter((player) => player.fplId).map((player) => [player.fplId as number, player.id]));
      const idMap = new Map<number, number>();
      legacyPlayers.forEach((player) => {
        if (player.id > 42) {
          const stableId = stableIdByFplId.get(player.id);
          if (stableId !== undefined && stableId !== player.id) idMap.set(player.id, stableId);
        }
      });
      if (!idMap.size) return;
      const remap = (id: number) => idMap.get(id) ?? id;
      setStarters((previous) => previous.map(remap));
      setBench((previous) => previous.map(remap));
      setGroups((previous) => previous.map((group) => ({ ...group, memberIds: group.memberIds.map(remap) })));
      setCaptainPlayerId((previous) => remap(previous));
      setViceCaptainPlayerId((previous) => remap(previous));
      setSubSourceId((previous) => previous === null ? null : remap(previous));
      setTransferOutId((previous) => previous === null ? null : remap(previous));
      setSelectedForNewGroup((previous) => previous.map(remap));
      setInspectedPlayerId((previous) => previous === null ? null : remap(previous));
      setTransferHistory((previous) => previous.map((record) => ({
        ...record, outPlayerId: remap(record.outPlayerId), inPlayerId: remap(record.inPlayerId),
      })));
      localStorage.removeItem('ftpl_fpl_players_v1');
    } catch {
      // Leave the user's existing state untouched if an old cache cannot be read.
    }
  }, [fplStatus, livePlayers]);

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('ftpl_starters_v1', JSON.stringify(starters));
      localStorage.setItem('ftpl_bench_v1', JSON.stringify(bench));
      localStorage.setItem('ftpl_groups_v1', JSON.stringify(groups));
      localStorage.setItem('ftpl_profile_v1', JSON.stringify(profile));
      localStorage.setItem('ftpl_fpl_players_v2', JSON.stringify(livePlayers));
    } catch {}
  }, [starters, bench, groups, profile, livePlayers]);

  const addToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  // Lookup Maps
  const playersMap = useMemo(() => {
    const m: Record<number, Player> = {};
    livePlayers.forEach((p) => {
      m[p.id] = p;
    });
    return m;
  }, [livePlayers]);

  const squadIds = useMemo(() => [...starters, ...bench], [starters, bench]);

  const playerToGroupMap = useMemo(() => {
    const map: Record<number, FTPLGroup> = {};
    groups.forEach((g) => {
      g.memberIds.forEach((pid) => {
        map[pid] = g;
      });
    });
    return map;
  }, [groups]);

  const assignedPlayerIds = useMemo(() => new Set(groups.flatMap((g) => g.memberIds)), [groups]);
  const unassignedPlayerIds = useMemo(
    () => squadIds.filter((id) => !assignedPlayerIds.has(id)),
    [squadIds, assignedPlayerIds]
  );

  const effectiveIndividualCaptainId = useMemo(
    () => resolveEffectiveCaptainId(playersMap, captainPlayerId, viceCaptainPlayerId, currentFplGameweekFinished),
    [playersMap, captainPlayerId, viceCaptainPlayerId, currentFplGameweekFinished]
  );

  const computedGroupScores = useMemo(
    () => computeAllGroupScores(
      groups, playersMap, captainGroupId, viceCaptainGroupId, effectiveIndividualCaptainId, simulateCaptainDnp
    ),
    [groups, playersMap, captainGroupId, viceCaptainGroupId, effectiveIndividualCaptainId, simulateCaptainDnp]
  );

  const totalGroupGwPoints = useMemo(
    () => computedGroupScores.reduce((sum, g) => sum + g.finalPoints, 0),
    [computedGroupScores]
  );

  const rawSquadGwPoints = useMemo(
    () => computedGroupScores.reduce((sum, g) => sum + g.rawPoints, 0),
    [computedGroupScores]
  );

  const teamValue = useMemo(
    () => Number(squadIds.reduce((sum, id) => sum + (playersMap[id]?.price ?? 0), 0).toFixed(1)),
    [squadIds, playersMap]
  );

  const clubCountsInSquad = useMemo(() => {
    const counts: Record<string, number> = {};
    squadIds.forEach((id) => {
      const c = playersMap[id]?.club;
      if (c) counts[c] = (counts[c] || 0) + 1;
    });
    return counts;
  }, [squadIds, playersMap]);

  // ============================================================================
  // MY TEAM HANDLERS (Substitutions, Formations, Captaincy)
  // ============================================================================

  const canSwapPlayers = (idA: number, idB: number): { valid: boolean; reason?: string } => {
    if (idA === idB) return { valid: false };
    const inStartersA = starters.includes(idA);
    const inStartersB = starters.includes(idB);
    if (inStartersA === inStartersB) return { valid: false, reason: 'Select one starter and one bench player' };

    const pA = playersMap[idA];
    const pB = playersMap[idB];
    if (!pA || !pB) return { valid: false };

    if (pA.position === 'GKP' || pB.position === 'GKP') {
      if (pA.position !== pB.position) return { valid: false, reason: 'Goalkeepers can only swap with Goalkeepers' };
      return { valid: true };
    }

    const newStarters = starters.map((id) => (id === (inStartersA ? idA : idB) ? (inStartersA ? idB : idA) : id));
    const defCount = newStarters.filter((id) => playersMap[id]?.position === 'DEF').length;
    const midCount = newStarters.filter((id) => playersMap[id]?.position === 'MID').length;
    const fwdCount = newStarters.filter((id) => playersMap[id]?.position === 'FWD').length;

    if (defCount < 3) return { valid: false, reason: 'Minimum 3 Defenders required' };
    if (midCount < 2) return { valid: false, reason: 'Minimum 2 Midfielders required' };
    if (fwdCount < 1) return { valid: false, reason: 'Minimum 1 Forward required' };
    return { valid: true };
  };

  const handlePlayerSlotClick = (playerId: number) => {
    if (subSourceId === null) {
      setSubSourceId(playerId);
      return;
    }
    if (subSourceId === playerId) {
      setSubSourceId(null);
      return;
    }
    const check = canSwapPlayers(subSourceId, playerId);
    if (!check.valid) {
      if (check.reason) addToast(check.reason, 'error');
      setSubSourceId(playerId);
      return;
    }
    const sourceIsStarter = starters.includes(subSourceId);
    const starterId = sourceIsStarter ? subSourceId : playerId;
    const benchId = sourceIsStarter ? playerId : subSourceId;

    const newStarters = starters.map((id) => (id === starterId ? benchId : id));
    const newBench = bench.map((id) => (id === benchId ? starterId : id));

    // Auto-update formation label
    const d = newStarters.filter((id) => playersMap[id]?.position === 'DEF').length;
    const m = newStarters.filter((id) => playersMap[id]?.position === 'MID').length;
    const f = newStarters.filter((id) => playersMap[id]?.position === 'FWD').length;
    const newForm = `${d}-${m}-${f}` as Formation;

    if (captainPlayerId === starterId) setCaptainPlayerId(benchId);
    if (viceCaptainPlayerId === starterId) setViceCaptainPlayerId(benchId);

    setStarters(newStarters);
    setBench(newBench);
    setFormation(newForm);
    setSubSourceId(null);
    addToast(`Substituted ${playersMap[starterId].webName} ↔ ${playersMap[benchId].webName} (${newForm})`, 'success');
  };

  const handleFormationChange = (targetForm: Formation) => {
    const { DEF, MID, FWD } = getFormationCounts(targetForm);
    const allGks = squadIds.filter((id) => playersMap[id].position === 'GKP');
    const allDefs = squadIds.filter((id) => playersMap[id].position === 'DEF');
    const allMids = squadIds.filter((id) => playersMap[id].position === 'MID');
    const allFwds = squadIds.filter((id) => playersMap[id].position === 'FWD');

    if (allDefs.length < DEF || allMids.length < MID || allFwds.length < FWD) {
      addToast(`Your squad does not have enough players for ${targetForm}`, 'error');
      return;
    }

    // Prioritize current starters first
    const sortByStarter = (ids: number[]) => [...ids].sort((a, b) => (starters.includes(b) ? 1 : 0) - (starters.includes(a) ? 1 : 0));
    const pickedGk = sortByStarter(allGks).slice(0, 1);
    const pickedDef = sortByStarter(allDefs).slice(0, DEF);
    const pickedMid = sortByStarter(allMids).slice(0, MID);
    const pickedFwd = sortByStarter(allFwds).slice(0, FWD);

    const newStarters = [...pickedGk, ...pickedDef, ...pickedMid, ...pickedFwd];
    const newBench = squadIds.filter((id) => !newStarters.includes(id));

    setStarters(newStarters);
    setBench(newBench);
    setFormation(targetForm);
    setSubSourceId(null);
    addToast(`Formation updated to ${targetForm}`, 'success');
  };

  // ============================================================================
  // FTPL GROUPS HANDLERS (Disband, Create with Number Reuse, Captaincy)
  // ============================================================================

  const handleDisbandGroup = (groupId: string) => {
    const grp = groups.find((g) => g.id === groupId);
    if (!grp) return;
    const remaining = groups.filter((g) => g.id !== groupId);
    setGroups(remaining);
    if (captainGroupId === groupId && remaining.length > 0) setCaptainGroupId(remaining[0].id);
    if (viceCaptainGroupId === groupId && remaining.length > 1) setViceCaptainGroupId(remaining[1].id);
    setGroupBuilderMode(true);
    addToast(`Group #${grp.number} disbanded — number #${grp.number} is now available for reuse`, 'info');
  };

  const toggleSelectForNewGroup = (playerId: number) => {
    if (selectedForNewGroup.includes(playerId)) {
      setSelectedForNewGroup((prev) => prev.filter((id) => id !== playerId));
      return;
    }
    if (selectedForNewGroup.length >= 3) {
      addToast('A group can have at most 3 players', 'error');
      return;
    }
    const candidateClub = playersMap[playerId].club;
    const existingClubs = selectedForNewGroup.map((id) => playersMap[id].club);
    if (existingClubs.includes(candidateClub)) {
      addToast(`Duplicate club (${candidateClub}) is not allowed inside a group`, 'error');
      return;
    }
    setSelectedForNewGroup((prev) => [...prev, playerId]);
  };

  const handleCreateGroupFromSelected = () => {
    if (selectedForNewGroup.length < 2 || selectedForNewGroup.length > 3) {
      addToast('A group must contain exactly 2 or 3 players', 'error');
      return;
    }
    const nextNumber = findLowestAvailableGroupNumber(groups);
    const paletteEntry = GROUP_PALETTE[(nextNumber - 1) % GROUP_PALETTE.length];
    const newGrp: FTPLGroup = {
      id: `grp-${Date.now()}`,
      number: nextNumber,
      color: paletteEntry.hex,
      colorName: paletteEntry.name,
      memberIds: selectedForNewGroup,
    };
    const updated = [...groups, newGrp].sort((a, b) => a.number - b.number);
    setGroups(updated);
    setSelectedForNewGroup([]);
    if (!captainGroupId) setCaptainGroupId(newGrp.id);
    addToast(`Created Group #${nextNumber} (${paletteEntry.name})`, 'success');
  };

  const handleResetDefaultGroups = () => {
    setGroups(INITIAL_GROUPS);
    setCaptainGroupId('grp-1');
    setViceCaptainGroupId('grp-2');
    setSelectedForNewGroup([]);
    setGroupBuilderMode(false);
    addToast('Restored default 5 confirmed groups', 'info');
  };

  // ============================================================================
  // TRANSFERS HANDLER (Group-preserving replacement)
  // ============================================================================

  const handleExecuteTransfer = (inPlayer: Player) => {
    if (transferOutId === null) {
      addToast('Select a player from your squad on the left to replace first', 'error');
      return;
    }
    const outPlayer = playersMap[transferOutId];
    if (!outPlayer) return;

    if (outPlayer.position !== inPlayer.position) {
      addToast(`Position mismatch: ${outPlayer.webName} (${outPlayer.position}) must be replaced by a ${outPlayer.position}`, 'error');
      return;
    }
    if (squadIds.includes(inPlayer.id)) {
      addToast(`${inPlayer.webName} is already in your squad`, 'error');
      return;
    }

    const availableAfterSale = Number((budget + outPlayer.price).toFixed(1));
    if (inPlayer.price > availableAfterSale) {
      addToast(`Insufficient budget: Need £${inPlayer.price.toFixed(1)}m, have £${availableAfterSale.toFixed(1)}m`, 'error');
      return;
    }

    // Club max 3 check
    const newClubCount = (clubCountsInSquad[inPlayer.club] || 0) + (outPlayer.club === inPlayer.club ? 0 : 1);
    if (newClubCount > 3) {
      addToast(`Max 3 players from ${CLUBS[inPlayer.club].name} allowed in squad`, 'error');
      return;
    }

    // Group duplicate club check
    const targetGroup = playerToGroupMap[outPlayer.id];
    if (targetGroup) {
      const otherMembersClubs = targetGroup.memberIds
        .filter((id) => id !== outPlayer.id)
        .map((id) => playersMap[id]?.club);
      if (otherMembersClubs.includes(inPlayer.club)) {
        addToast(`Group #${targetGroup.number} already has a ${inPlayer.club} player — no duplicate club in a group!`, 'error');
        return;
      }
    }

    // Execute swap in starters/bench, groups, budget, history
    const newBudget = Number((availableAfterSale - inPlayer.price).toFixed(1));
    setBudget(newBudget);
    setFreeTransfers((ft) => Math.max(0, ft - 1));
    setStarters((prev) => prev.map((id) => (id === outPlayer.id ? inPlayer.id : id)));
    setBench((prev) => prev.map((id) => (id === outPlayer.id ? inPlayer.id : id)));
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        memberIds: g.memberIds.map((id) => (id === outPlayer.id ? inPlayer.id : id)),
      }))
    );
    if (captainPlayerId === outPlayer.id) setCaptainPlayerId(inPlayer.id);
    if (viceCaptainPlayerId === outPlayer.id) setViceCaptainPlayerId(inPlayer.id);

    const record: TransferRecord = {
      id: `tr-${Date.now()}`,
      gw: 16,
      outPlayerId: outPlayer.id,
      inPlayerId: inPlayer.id,
      groupNumber: targetGroup?.number ?? 1,
      priceDiff: Number((inPlayer.price - outPlayer.price).toFixed(1)),
      timestamp: 'Just now',
    };
    setTransferHistory((prev) => [record, ...prev]);
    setTransferOutId(inPlayer.id);
    addToast(`Transferred ${outPlayer.webName} → ${inPlayer.webName} in Group #${targetGroup?.number ?? 1}`, 'success');
  };

  // ============================================================================
  // LEAGUES HANDLERS
  // ============================================================================

  const handleCreatePrivateLeague = () => {
    const trimmed = newLeagueName.trim();
    if (!trimmed) {
      addToast('Enter a league name', 'error');
      return;
    }
    const code = `FTPL-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const newLeague: League = {
      id: `priv-${Date.now()}`,
      name: trimmed,
      type: 'private',
      code,
      entries: [
        {
          rank: 1,
          prevRank: 1,
          teamName: profile.teamName,
          username: profile.username,
          activeGwPoints: totalGroupGwPoints,
          completedGwPoints: 104,
          totalPoints: 1468,
          isUser: true,
          captainGroupGrade: computedGroupScores.find((g) => g.isCaptain)?.grade ?? 'S',
        },
      ],
    };
    setLeagues((prev) => [...prev, newLeague]);
    setActiveLeagueId(newLeague.id);
    setNewLeagueName('');
    setShowCreateLeagueModal(false);
    addToast(`Created "${trimmed}" (Code: ${code})`, 'success');
  };

  const handleJoinPrivateLeague = () => {
    const code = joinLeagueCode.trim().toUpperCase();
    if (!code) {
      addToast('Enter a league invite code', 'error');
      return;
    }
    const joined: League = {
      id: `priv-join-${Date.now()}`,
      name: `Champions Circle (${code})`,
      type: 'private',
      code,
      entries: [
        { rank: 1, prevRank: 1, teamName: 'London Royals', username: '@henry_14', activeGwPoints: 127, completedGwPoints: 111, totalPoints: 1479, captainGroupGrade: 'S' },
        { rank: 2, prevRank: 2, teamName: profile.teamName, username: profile.username, activeGwPoints: totalGroupGwPoints, completedGwPoints: 104, totalPoints: 1468, isUser: true, captainGroupGrade: 'S' },
        { rank: 3, prevRank: 3, teamName: 'Kigali Gunners', username: '@eric_ars', activeGwPoints: 114, completedGwPoints: 99, totalPoints: 1411, captainGroupGrade: 'A' },
      ],
    };
    setLeagues((prev) => [...prev, joined]);
    setActiveLeagueId(joined.id);
    setJoinLeagueCode('');
    setShowCreateLeagueModal(false);
    addToast(`Joined league ${code}`, 'success');
  };

  // ============================================================================
  // PROFILE HANDLER (With Season Cooldown)
  // ============================================================================

  const handleSaveProfile = () => {
    if (profile.seasonCustomised) {
      addToast('Profile customisation is locked for the 2026/27 season cooldown', 'error');
      return;
    }
    if (!draftProfile.teamName.trim() || !draftProfile.username.trim()) {
      addToast('Team Name and Username are required', 'error');
      return;
    }
    const formattedUsername = draftProfile.username.startsWith('@')
      ? draftProfile.username
      : `@${draftProfile.username}`;
    const updated: UserProfile = {
      ...draftProfile,
      username: formattedUsername,
      seasonCustomised: true,
      lastCustomisedDate: 'Dec 06, 2026',
    };
    setProfile(updated);
    setDraftProfile(updated);
    addToast('Profile & Team Badge saved! Season cooldown (2026/27) is now active.', 'success');
  };

  const handleResetCooldownDemo = () => {
    const unlocked = { ...profile, seasonCustomised: false, lastCustomisedDate: null };
    setProfile(unlocked);
    setDraftProfile(unlocked);
    addToast('Demo: Season cooldown unlocked for testing', 'info');
  };

  // ============================================================================
  // NAVIGATION CONFIG
  // ============================================================================

  const navItems: { id: NavSection; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-4 h-4" /> },
    { id: 'my-team', label: 'My Team', icon: <Shirt className="w-4 h-4" /> },
    { id: 'points', label: 'Points', icon: <Award className="w-4 h-4" /> },
    { id: 'transfers', label: 'Transfers', icon: <ArrowLeftRight className="w-4 h-4" />, badge: `${freeTransfers}` },
    { id: 'leagues', label: 'Leagues', icon: <Trophy className="w-4 h-4" /> },
    { id: 'fixtures', label: 'Fixtures', icon: <Calendar className="w-4 h-4" /> },
    { id: 'statistics', label: 'Statistics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'groups', label: 'Groups', icon: <Layers className="w-4 h-4" />, badge: `${groups.length}` },
    { id: 'history', label: 'History', icon: <History className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
  ];

  // ============================================================================
  // SUB-COMPONENTS: PITCH PLAYER CARD & PLAYER INSPECTOR MODAL
  // ============================================================================

  const renderPitchPlayerCard = (player: Player, isBenchCard = false) => {
    const group = playerToGroupMap[player.id];
    const isSelectedForSub = subSourceId === player.id;
    const swapCheck = subSourceId !== null && subSourceId !== player.id ? canSwapPlayers(subSourceId, player.id) : null;
    const isValidSwapTarget = swapCheck?.valid ?? false;
    const isCap = captainPlayerId === player.id;
    const isVc = viceCaptainPlayerId === player.id;
    const nextFix = player.nextFixtures[0];

    return (
      <div
        key={player.id}
        onClick={() => handlePlayerSlotClick(player.id)}
        className={`group relative flex flex-col items-center cursor-pointer transition-all duration-200 select-none ${
          isBenchCard ? 'w-24 sm:w-28' : 'w-20 sm:w-24 md:w-28'
        } ${isSelectedForSub ? 'scale-105 z-20' : 'hover:-translate-y-1'}`}
      >
        {/* Selection / Swap Ring */}
        {(isSelectedForSub || isValidSwapTarget) && (
          <div
            className={`absolute -inset-1.5 rounded-xl border-2 pointer-events-none animate-pulse ${
              isSelectedForSub
                ? 'border-[#04F5FF] bg-[#04F5FF]/15'
                : 'border-[#00FF87] bg-[#00FF87]/15'
            }`}
          />
        )}

        {/* Top Badges: Group Pill + C/VC */}
        <div className="flex items-center justify-between w-full px-1 mb-0.5 z-10">
          {group ? (
            <span
              className="text-[9px] font-black px-1.5 py-0.5 rounded-full shadow-sm text-[#1A001D]"
              style={{ backgroundColor: group.color }}
              title={`Group #${group.number} (${group.colorName})`}
            >
              G{group.number}
            </span>
          ) : (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-red-600 text-white">NO GRP</span>
          )}

          <div className="flex items-center gap-0.5">
            {isCap && (
              <span className="w-4 h-4 rounded-full bg-[#240028] border border-[#00FF87] text-[#00FF87] text-[9px] font-black flex items-center justify-center shadow">
                C
              </span>
            )}
            {isVc && (
              <span className="w-4 h-4 rounded-full bg-[#240028] border border-[#04F5FF] text-[#04F5FF] text-[9px] font-black flex items-center justify-center shadow">
                V
              </span>
            )}
          </div>
        </div>

        {/* Jersey SVG */}
        <div className="relative">
          <ClubKitSVG clubCode={player.club} isGK={player.position === 'GKP'} size={isBenchCard ? 44 : 48} />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInspectedPlayerId(player.id);
            }}
            title="Player details & captaincy"
            className="absolute -right-2 top-0 w-5 h-5 rounded-full bg-[#240028]/90 text-white/80 hover:text-[#00FF87] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow"
          >
            <Info className="w-3 h-3" />
          </button>
        </div>

        {/* Nameplate (Authentic FPL Two-Tone) */}
        <div className="w-full rounded-md overflow-hidden shadow-md border border-black/15 text-center mt-0.5">
          <div className="bg-white px-1 py-0.5 truncate">
            <span className="text-[10px] sm:text-[11px] font-bold text-[#240028] tracking-tight">
              {player.webName}
            </span>
          </div>
          <div className="bg-[#37003C] text-white px-1 py-0.5 flex items-center justify-between text-[9px] font-bold">
            <span className="text-purple-200">{player.club}</span>
            <span className="text-[#00FF87]">{player.gwPoints} pts</span>
          </div>
          <div className="bg-[#240028] text-purple-100 px-1 py-0.5 flex items-center justify-between text-[8px] font-semibold">
            <span>£{player.price.toFixed(1)}m</span>
            {nextFix && (
              <span className={`px-1 rounded text-[8px] font-bold ${getFdrBadgeClass(nextFix.fdr)}`}>
                {nextFix.opponent}({nextFix.isHome ? 'H' : 'A'})
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // SECTION 1: HOME (DASHBOARD)
  // ============================================================================

  const renderHome = () => (
    <div className="ftpl-dashboard space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#37003C] via-[#28002C] to-[#17001A] text-white p-6 md:p-8 shadow-xl border border-purple-500/20">
        <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-[#00FF87]/10 blur-3xl pointer-events-none" />
        <div className="absolute right-20 -bottom-20 w-64 h-64 rounded-full bg-[#04F5FF]/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <TeamBadgeSVG profile={profile} size={68} />
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-[#00FF87] text-[#240028]">
                  Gameweek {currentFplGameweek ?? '—'} {fplStatus === 'live' ? 'Live' : 'Data'}
                </span>
                <span className="text-xs font-semibold text-purple-200 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-[#04F5FF]" /> {groups.length} Active Groups Confirmed
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{profile.teamName}</h1>
              <p className="text-sm text-purple-200/90">
                Manager: <span className="font-semibold text-white">{profile.managerName}</span> ({profile.username}) • {profile.region}
              </p>
            </div>
          </div>

          {/* Deadline Countdown */}
          <div className="bg-[#1A001D]/80 backdrop-blur-md border border-purple-400/25 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#04F5FF] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> GW{deadlineGameweek ?? currentFplGameweek ?? '—'} Deadline
              </p>
              <p className="text-xs text-purple-200 mt-0.5">{nextDeadline ? new Date(nextDeadline).toLocaleString() : 'Awaiting official deadline'}</p>
            </div>
            <div className="flex items-center gap-2">
              {[
                { val: countdown.days, label: 'D' },
                { val: countdown.hours, label: 'H' },
                { val: countdown.mins, label: 'M' },
                { val: countdown.secs, label: 'S' },
              ].map((item) => (
                <div key={item.label} className="bg-[#37003C] border border-purple-400/30 rounded-lg px-2.5 py-1.5 text-center min-w-[44px]">
                  <div className="text-lg font-black tabular-nums text-[#00FF87] leading-none">
                    {String(item.val).padStart(2, '0')}
                  </div>
                  <div className="text-[9px] font-bold text-purple-200 mt-0.5">{item.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Key KPI Strip */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6 pt-6 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-[11px] font-semibold text-purple-200 uppercase">Total Points</p>
            <p className="text-2xl font-black text-white mt-0.5 tabular-nums">{[...starters, ...bench].reduce((sum, id) => sum + (playersMap[id]?.totalPoints ?? 0), 0).toLocaleString()}</p>
            <p className="text-[11px] text-purple-200 font-semibold mt-0.5">Current squad season points</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-[11px] font-semibold text-purple-200 uppercase">Active Groups</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <p className="text-2xl font-black text-white tabular-nums">{groups.length}</p>
              <TrendingUp className="w-4 h-4 text-[#00FF87]" />
            </div>
            <p className="text-[11px] text-purple-200 font-semibold mt-0.5">Your confirmed groups</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-[11px] font-semibold text-purple-200 uppercase">GW{currentFplGameweek ?? '—'} Points</p>
            <p className="text-2xl font-black text-[#00FF87] mt-0.5 tabular-nums">{totalGroupGwPoints}</p>
            <p className="text-[11px] text-purple-200 mt-0.5">Raw: {rawSquadGwPoints} pts</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-[11px] font-semibold text-purple-200 uppercase">Starting XI</p>
            <p className="text-2xl font-black text-[#04F5FF] mt-0.5 tabular-nums">{starters.length}</p>
            <p className="text-[11px] text-purple-200 mt-0.5">Players selected to start</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-[11px] font-semibold text-purple-200 uppercase">Team Value</p>
            <p className="text-2xl font-black text-white mt-0.5 tabular-nums">£{teamValue.toFixed(1)}m</p>
            <p className="text-[11px] text-purple-200 font-semibold mt-0.5">Current squad value</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/10">
            <p className="text-[11px] font-semibold text-purple-200 uppercase">In The Bank</p>
            <p className="text-2xl font-black text-amber-300 mt-0.5 tabular-nums">£{budget.toFixed(1)}m</p>
            <p className="text-[11px] text-purple-200 mt-0.5">{freeTransfers} Free Transfers</p>
          </div>
        </div>
      </div>

      {/* Main Grid: Group Performance Summary + Recent Performance Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Group Performance Summary */}
        <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-black text-[#240028] flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#37003C]" /> FTPL Group Performance Summary
              </h2>
              <p className="text-xs text-slate-500">Graded by average member output • Captaincy applied post-grading</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('groups')}
              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#37003C] text-white hover:bg-[#4e0056] transition-colors"
            >
              Manage Groups
            </button>
          </div>

          <div className="space-y-3">
            {computedGroupScores.map((gs) => (
              <div
                key={gs.group.id}
                onClick={() => openGroup(gs.group.id)}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-[#37003C]/40 hover:bg-purple-50/30 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm text-[#1A001D] shadow-sm shrink-0"
                    style={{ backgroundColor: gs.group.color }}
                  >
                    #{gs.group.number}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#240028]">Group #{gs.group.number}</span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${gs.gradeColorClass}`}>
                        Grade {gs.grade} ({gs.multiplier.toFixed(2)}x)
                      </span>
                      {gs.isCaptain && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#240028] text-[#00FF87]">
                          CAPTAIN GROUP
                        </span>
                      )}
                      {gs.isViceCaptain && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-800 text-[#04F5FF]">
                          {gs.vcActivated ? 'VC ACTIVE!' : 'VICE-CAPTAIN'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      {gs.members.map((m) => (
                        <span key={m.id} className="text-xs text-slate-600 font-medium bg-slate-100 px-2 py-0.5 rounded">
                          {m.webName} <span className="text-[#37003C] font-bold">({m.gwPoints})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex sm:flex-col items-end justify-between sm:justify-center shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                  <div className="text-right">
                    <span className="text-xl font-black text-[#37003C] tabular-nums">{gs.finalPoints}</span>
                    <span className="text-xs font-bold text-slate-500 ml-1">pts</span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Raw {gs.rawPoints} → Graded {gs.gradedPoints}
                    {gs.captainBonusApplied > 0 ? ` +${gs.captainBonusApplied} C` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Performance Chart */}
        <div className="lg:col-span-5 bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-lg font-black text-[#240028]">Recent Performance</h2>
              <p className="text-xs text-slate-500">Your FTPL GW Points vs Global Average (demo history)</p>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
              5-GW Avg: 105.0
            </span>
          </div>
          <div className="relative h-64 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={GW_HISTORY_CHART} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="ftplUserGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#37003C" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#37003C" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="ftplAvgGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00FF87" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#00FF87" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="gw" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="user" name="Your Points" stroke="#37003C" strokeWidth={2.5} fill="url(#ftplUserGrad)" />
                <Area type="monotone" dataKey="avg" name="Global Avg" stroke="#10b981" strokeWidth={2} fill="url(#ftplAvgGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setActiveTab('my-team')}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#00FF87] hover:bg-[#00e67a] text-[#240028] font-black text-xs transition-colors"
            >
              <Shirt className="w-4 h-4" /> Manage Pitch XI
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transfers')}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#37003C] hover:bg-[#4e0056] text-white font-bold text-xs transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" /> Transfer Market
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Latest Points + Upcoming Fixtures */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Latest Points Top Performers */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-black text-[#240028]">Latest Points — GW{currentFplGameweek ?? '—'} Starters</h2>
            <button
              type="button"
              onClick={() => setActiveTab('points')}
              className="text-xs font-bold text-[#37003C] hover:underline"
            >
              Full Breakdown →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {starters
              .map((id) => playersMap[id])
              .sort((a, b) => b.gwPoints - a.gwPoints)
              .slice(0, 5)
              .map((p) => {
                const grp = playerToGroupMap[p.id];
                return (
                  <div key={p.id} className="py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <ClubKitSVG clubCode={p.club} isGK={p.position === 'GKP'} size={34} />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#240028]">{p.webName}</span>
                          {grp && (
                            <span
                              className="text-[10px] font-black px-1.5 py-0.2 rounded text-[#1A001D]"
                              style={{ backgroundColor: grp.color }}
                            >
                              G{grp.number}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">{p.gwEvents}</p>
                      </div>
                    </div>
                    <span className="text-base font-black text-[#37003C] tabular-nums">{p.gwPoints} pts</span>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Upcoming Fixtures Preview */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-black text-[#240028]">Upcoming GW{currentFplGameweek ?? '—'} Fixtures</h2>
            <button
              type="button"
              onClick={() => setActiveTab('fixtures')}
              className="text-xs font-bold text-[#37003C] hover:underline"
            >
              All Fixtures →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {FIXTURES_DATA.filter((f) => f.gw === (currentFplGameweek || 16))
              .slice(0, 6)
              .map((fix) => (
                <div key={fix.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-[#240028]">{fix.homeClub}</span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${getFdrBadgeClass(fix.homeFdr)}`}>
                      {fix.homeFdr}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">{fix.kickoff}</span>
                  <div className="flex items-center gap-2">
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${getFdrBadgeClass(fix.awayFdr)}`}>
                      {fix.awayFdr}
                    </span>
                    <span className="text-xs font-black text-[#240028]">{fix.awayClub}</span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );

  // ============================================================================
  // SECTION 2: MY TEAM (REALISTIC PITCH, SUBSTITUTIONS, FORMATIONS, C/VC)
  // ============================================================================

  const openGroup = (groupId: string) => {
    setSelectedGroupId(groupId);
    setActiveTab('groups');
  };

  const renderMyTeam = () => {
    const gks = starters.map((id) => playersMap[id]).filter((p) => p?.position === 'GKP');
    const defs = starters.map((id) => playersMap[id]).filter((p) => p?.position === 'DEF');
    const mids = starters.map((id) => playersMap[id]).filter((p) => p?.position === 'MID');
    const fwds = starters.map((id) => playersMap[id]).filter((p) => p?.position === 'FWD');
    const benchPlayers = bench.map((id) => playersMap[id]).filter(Boolean);

    const formations: Formation[] = ['3-4-3', '3-5-2', '4-3-3', '4-4-2', '4-5-1', '5-3-2', '5-4-1'];

    return (
      <div className="ftpl-team-page space-y-6">
        {/* Top Control Bar */}
        <div className="bg-gradient-to-r from-[#37003C] to-[#240028] text-white rounded-2xl p-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black">Pick Team — Gameweek {currentFplGameweek ?? '—'}</h1>
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-[#00FF87] text-[#240028]">
                {formation}
              </span>
            </div>
            <p className="text-xs text-purple-200 mt-1">
              Click any player to substitute with the bench, or hover <Info className="w-3 h-3 inline" /> to set Captain (C) / Vice-Captain (VC).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Formation Selector */}
            <div className="flex items-center gap-1.5 bg-white/10 rounded-xl p-1">
              <span className="text-[11px] font-bold text-purple-200 px-2">Formation:</span>
              <select
                value={formation}
                onChange={(e) => handleFormationChange(e.target.value as Formation)}
                className="bg-[#240028] text-white text-xs font-bold px-2.5 py-1.5 rounded-lg border border-purple-400/30 outline-none cursor-pointer"
              >
                {formations.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            {/* Pitch / List Toggle */}
            <div className="flex items-center bg-white/10 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setTeamViewMode('pitch')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  teamViewMode === 'pitch' ? 'bg-[#00FF87] text-[#240028]' : 'text-white hover:bg-white/10'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Pitch
              </button>
              <button
                type="button"
                onClick={() => setTeamViewMode('list')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  teamViewMode === 'list' ? 'bg-[#00FF87] text-[#240028]' : 'text-white hover:bg-white/10'
                }`}
              >
                <List className="w-3.5 h-3.5" /> List
              </button>
            </div>

            {/* Team Total Points Badge */}
            <div className="bg-[#1A001D] border border-[#00FF87]/40 rounded-xl px-4 py-2 text-right">
              <div className="text-[10px] font-bold uppercase text-purple-200">Team Total (Grouped)</div>
              <div className="text-lg font-black text-[#00FF87] tabular-nums">{totalGroupGwPoints} pts</div>
            </div>
          </div>
        </div>

        {/* Substitution Banner */}
        {subSourceId !== null && (
          <div className="bg-[#04F5FF]/15 border border-[#04F5FF] text-[#240028] rounded-xl px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              <ArrowLeftRight className="w-4 h-4 text-[#37003C]" />
              <span>
                Selected <span className="underline">{playersMap[subSourceId]?.webName}</span> ({playersMap[subSourceId]?.position}). Click a highlighted green player to complete substitution.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSubSourceId(null)}
              className="text-xs font-bold px-3 py-1 rounded-lg bg-[#240028] text-white"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="ftpl-team-layout grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Pitch / List Area */}
          <div className="xl:col-span-8">
            {teamViewMode === 'pitch' ? (
              <div className="space-y-4">
                {/* Realistic Football Pitch */}
                <div
                  className="ftpl-football-pitch relative rounded-2xl overflow-hidden shadow-xl border-4 border-emerald-900/40 py-6 px-2 sm:px-6"
                  style={{
                    background:
                      'repeating-linear-gradient(180deg, #16803c 0px, #16803c 48px, #198c43 48px, #198c43 96px)',
                  }}
                >
                  {/* Pitch Markings SVG */}
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none opacity-30"
                    viewBox="0 0 800 620"
                    preserveAspectRatio="none"
                  >
                    <rect x="24" y="16" width="752" height="588" fill="none" stroke="white" strokeWidth="3" />
                    <line x1="24" y1="310" x2="776" y2="310" stroke="white" strokeWidth="3" />
                    <circle cx="400" cy="310" r="70" fill="none" stroke="white" strokeWidth="3" />
                    <circle cx="400" cy="310" r="5" fill="white" />
                    {/* Top Penalty Box */}
                    <rect x="220" y="16" width="360" height="105" fill="none" stroke="white" strokeWidth="3" />
                    <rect x="300" y="16" width="200" height="42" fill="none" stroke="white" strokeWidth="3" />
                    {/* Bottom Penalty Box */}
                    <rect x="220" y="499" width="360" height="105" fill="none" stroke="white" strokeWidth="3" />
                    <rect x="300" y="562" width="200" height="42" fill="none" stroke="white" strokeWidth="3" />
                  </svg>

                  {/* Pitch Rows: GKP -> DEF -> MID -> FWD */}
                  <div className="relative z-10 flex flex-col gap-5 sm:gap-7">
                    <div className="flex justify-center gap-3 sm:gap-6">
                      {gks.map((p) => renderPitchPlayerCard(p))}
                    </div>
                    <div className="flex justify-center gap-2 sm:gap-5 flex-wrap">
                      {defs.map((p) => renderPitchPlayerCard(p))}
                    </div>
                    <div className="flex justify-center gap-2 sm:gap-5 flex-wrap">
                      {mids.map((p) => renderPitchPlayerCard(p))}
                    </div>
                    <div className="flex justify-center gap-3 sm:gap-7 flex-wrap">
                      {fwds.map((p) => renderPitchPlayerCard(p))}
                    </div>
                  </div>
                </div>

                {/* Substitutes Dugout Bench */}
                <div className="bg-gradient-to-r from-[#240028] to-[#37003C] rounded-2xl p-4 sm:p-5 shadow-md border border-purple-500/20">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-black uppercase tracking-wider text-[#00FF87]">
                      Substitutes Bench (Click to swap)
                    </span>
                    <span className="text-[11px] text-purple-200 font-medium">
                      Bench players still contribute to their FTPL Group raw score
                    </span>
                  </div>
                  <div className="flex items-center justify-around sm:justify-center gap-3 sm:gap-8 flex-wrap">
                    {benchPlayers.map((p, idx) => (
                      <div key={p.id} className="flex flex-col items-center">
                        <span className="text-[10px] font-bold text-purple-200 mb-1">
                          {idx === 0 ? 'GKP' : `SUB ${idx}`}
                        </span>
                        {renderPitchPlayerCard(p, true)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* List View */
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#37003C] text-white text-[11px] uppercase tracking-wider">
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Player</th>
                      <th className="py-3 px-4">Group</th>
                      <th className="py-3 px-4">Price</th>
                      <th className="py-3 px-4 text-right">GW Pts</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {[...starters, ...bench].map((id) => {
                      const p = playersMap[id];
                      const grp = playerToGroupMap[id];
                      const isBench = bench.includes(id);
                      return (
                        <tr key={id} className={isBench ? 'bg-slate-50/80' : 'hover:bg-purple-50/40'}>
                          <td className="py-2.5 px-4">
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded ${
                                isBench ? 'bg-slate-200 text-slate-700' : 'bg-[#00FF87] text-[#240028]'
                              }`}
                            >
                              {isBench ? 'BENCH' : p.position}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-bold text-[#240028]">
                            {p.webName} <span className="text-xs font-medium text-slate-500">({p.club})</span>
                            {captainPlayerId === id && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#240028] text-[#00FF87]">C</span>}
                            {viceCaptainPlayerId === id && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-[#04F5FF]">VC</span>}
                          </td>
                          <td className="py-2.5 px-4">
                            {grp && (
                              <span className="text-[11px] font-black px-2 py-0.5 rounded-full text-[#1A001D]" style={{ backgroundColor: grp.color }}>
                                G#{grp.number}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-semibold">£{p.price.toFixed(1)}m</td>
                          <td className="py-2.5 px-4 text-right font-black text-[#37003C]">{p.gwPoints}</td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handlePlayerSlotClick(id)}
                              className="text-xs font-bold px-2.5 py-1 rounded-lg bg-purple-100 text-[#37003C] hover:bg-purple-200 mr-1.5"
                            >
                              {subSourceId === id ? 'Selected' : 'Sub'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setInspectedPlayerId(id)}
                              className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
                            >
                              C / VC
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right Sidebar: Captaincy & Group Link */}
          <div className="xl:col-span-4 space-y-5">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
              <h3 className="text-base font-black text-[#240028] flex items-center gap-2 mb-3">
                <Crown className="w-4 h-4 text-amber-500" /> Captain & Vice-Captain
              </h3>
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
                  <label className="text-[11px] font-bold uppercase text-[#37003C] block mb-1">
                    Pitch Captain (C)
                  </label>
                  <select
                    value={captainPlayerId}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateCaptaincySelection({
                        captainPlayerId: val,
                        viceCaptainPlayerId: val === viceCaptainPlayerId ? captainPlayerId : viceCaptainPlayerId,
                      });
                    }}
                    className="w-full bg-white border border-purple-200 rounded-lg px-3 py-2 text-sm font-bold text-[#240028]"
                  >
                    {starters.map((id) => (
                      <option key={id} value={id}>
                        {playersMap[id].webName} ({playersMap[id].club} • {playersMap[id].gwPoints} pts)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                    Pitch Vice-Captain (VC)
                  </label>
                  <select
                    value={viceCaptainPlayerId}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateCaptaincySelection({
                        captainPlayerId: val === captainPlayerId ? viceCaptainPlayerId : captainPlayerId,
                        viceCaptainPlayerId: val,
                      });
                    }}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-bold text-[#240028]"
                  >
                    {starters.map((id) => (
                      <option key={id} value={id}>
                        {playersMap[id].webName} ({playersMap[id].club} • {playersMap[id].gwPoints} pts)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Active Groups Mini-Panel */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-black text-[#240028]">Squad Group Mapping</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('groups')}
                  className="text-xs font-bold text-[#37003C] hover:underline"
                >
                  Open Groups →
                </button>
              </div>
              <div className="space-y-2.5">
                {computedGroupScores.map((gs) => (
                  <div key={gs.group.id} onClick={() => openGroup(gs.group.id)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') openGroup(gs.group.id); }} className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between cursor-pointer hover:border-[#37003C]/40 hover:bg-purple-50/50">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black text-[#1A001D]"
                        style={{ backgroundColor: gs.group.color }}
                      >
                        G{gs.group.number}
                      </span>
                      <div className="text-xs font-semibold text-slate-700">
                        {gs.members.map((m) => m.webName).join(' • ')}
                      </div>
                    </div>
                    <span className="text-xs font-black text-[#37003C]">{gs.finalPoints} pts</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // SECTION 3: FTPL GROUPS SYSTEM & SCORING ENGINE
  // ============================================================================

  const renderGroups = () => {
    const selectedGroupScore = computedGroupScores.find((score) => score.group.id === selectedGroupId) ?? null;
    const squadValidClubs = Object.entries(clubCountsInSquad).every(([, count]) => count <= 3);

    return (
      <div className="space-y-6">
        {/* Header & Controls */}
        <div className="bg-gradient-to-br from-[#37003C] via-[#240028] to-[#160019] text-white rounded-2xl p-6 shadow-xl">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-[#00FF87] text-[#240028]">
                  FTPL Core Mechanic
                </span>
                <span className="text-xs text-[#04F5FF] font-bold">2 or 3 Players Per Group • Reusable Group #s</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black">FTPL Groups & Scoring Matrix</h1>
              <p className="text-xs sm:text-sm text-purple-200 mt-1 max-w-2xl">
                Every player must belong to a group of 2 or 3 players with no duplicate clubs inside a group. Group Grades amplify raw points, and Group Captaincy (+25% of raw points) applies after grading.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSimulateCaptainDnp((v) => !v)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                  simulateCaptainDnp
                    ? 'bg-[#E90052] border-[#E90052] text-white'
                    : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                {simulateCaptainDnp ? 'Simulating: Captain Group DNP (VC Active!)' : 'Test VC Takeover (Simulate Cap DNP)'}
              </button>

              <button
                type="button"
                onClick={() => setGroupBuilderMode((v) => !v)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                  groupBuilderMode ? 'bg-[#04F5FF] text-[#240028]' : 'bg-[#00FF87] text-[#240028]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                {groupBuilderMode ? 'Close Group Studio' : 'Regroup / Reuse Numbers'}
              </button>

              <button
                type="button"
                onClick={handleResetDefaultGroups}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-purple-100 flex items-center gap-1"
                title="Reset to default 5 groups"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>

          {/* Rule Compliance Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-white/10 text-xs">
            <div className="flex items-center gap-2">
              {unassignedPlayerIds.length === 0 ? (
                <Check className="w-4 h-4 text-[#00FF87] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>
                {unassignedPlayerIds.length === 0
                  ? 'All 15 players grouped'
                  : `${unassignedPlayerIds.length} unassigned players`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {groups.every((g) => g.memberIds.length === 2 || g.memberIds.length === 3) ? (
                <Check className="w-4 h-4 text-[#00FF87] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span>2–3 players per group</span>
            </div>
            <div className="flex items-center gap-2">
              {squadValidClubs ? (
                <Check className="w-4 h-4 text-[#00FF87] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span>Max 3 players per club</span>
            </div>
            <div className="flex items-center gap-2">
              {computedGroupScores.every((g) => !g.hasDuplicateClub) ? (
                <Check className="w-4 h-4 text-[#00FF87] shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span>No duplicate club in groups</span>
            </div>
          </div>
        </div>

        {/* Group Builder / Re-organizer Studio (when active or unassigned players exist) */}
        {(groupBuilderMode || unassignedPlayerIds.length > 0) && (
          <div className="bg-white rounded-2xl border-2 border-[#04F5FF] p-5 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-black text-[#240028]">
                  Group Studio — Next Available Number: #{findLowestAvailableGroupNumber(groups)}
                </h2>
                <p className="text-xs text-slate-600">
                  Disband any group below to free its number, then select 2 or 3 unassigned players (from different clubs) to form a new group.
                </p>
              </div>
              <button
                type="button"
                disabled={selectedForNewGroup.length < 2}
                onClick={handleCreateGroupFromSelected}
                className="px-4 py-2 rounded-xl text-xs font-black bg-[#37003C] text-white disabled:opacity-40 hover:bg-[#4e0056] transition-colors"
              >
                Create Group #{findLowestAvailableGroupNumber(groups)} ({selectedForNewGroup.length}/3 selected)
              </button>
            </div>

            {unassignedPlayerIds.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 text-xs text-slate-600 font-medium text-center">
                All 15 squad players are currently assigned. Click <strong>"Disband"</strong> on any group card below to free its players and recycle its group number.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {unassignedPlayerIds.map((pid) => {
                  const p = playersMap[pid];
                  const isSelected = selectedForNewGroup.includes(pid);
                  return (
                    <button
                      type="button"
                      key={pid}
                      onClick={() => toggleSelectForNewGroup(pid)}
                      className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                        isSelected
                          ? 'border-[#37003C] bg-purple-100 ring-2 ring-[#37003C]'
                          : 'border-slate-200 bg-slate-50 hover:border-purple-300'
                      }`}
                    >
                      <ClubKitSVG clubCode={p.club} isGK={p.position === 'GKP'} size={30} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#240028] truncate">{p.webName}</div>
                        <div className="text-[10px] text-slate-500 font-semibold">
                          {p.club} • {p.position}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {selectedGroupScore && (
          <div className="bg-white rounded-2xl border border-[#37003C]/20 shadow-sm p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-[#1A001D]" style={{ backgroundColor: selectedGroupScore.group.color }}>
                  #{selectedGroupScore.group.number}
                </span>
                <div>
                  <h2 className="font-black text-[#240028]">Group #{selectedGroupScore.group.number} details</h2>
                  <p className="text-xs text-slate-500">{selectedGroupScore.group.colorName} · {selectedGroupScore.members.length} players · Grade {selectedGroupScore.grade}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedGroupId(null)} className="text-xs font-bold text-slate-500 hover:text-[#240028]">Close</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {selectedGroupScore.members.map((player) => (
                <div key={player.id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#240028] truncate">{player.webName}</p>
                    <p className="text-[11px] text-slate-500">{player.position} · {player.club}</p>
                    {(captainPlayerId === player.id || viceCaptainPlayerId === player.id) && (
                      <p className="text-[10px] font-bold text-[#37003C] mt-1">{captainPlayerId === player.id ? 'Individual Captain' : 'Vice-Captain'}</p>
                    )}
                  </div>
                  <span className="text-sm font-black text-[#240028] shrink-0">{player.gwPoints} pts</span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>Individual captain bonus: <strong>{selectedGroupScore.individualCaptainBonusApplied}</strong></span>
              <span>Raw points: <strong>{selectedGroupScore.rawPoints}</strong></span>
              <span>Graded points: <strong>{selectedGroupScore.gradedPoints}</strong></span>
              <span>Group-captain bonus: <strong>{selectedGroupScore.captainBonusApplied}</strong></span>
              <span>Final points: <strong>{selectedGroupScore.finalPoints}</strong></span>
            </div>
          </div>
        )}

        {/* Group Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {computedGroupScores.map((gs) => (
            <div
              key={gs.group.id}
              role="button"
              tabIndex={0}
              aria-pressed={selectedGroupId === gs.group.id}
              onClick={() => setSelectedGroupId(gs.group.id)}
              onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedGroupId(gs.group.id); }}
              className={"bg-white rounded-2xl shadow-sm border overflow-hidden flex flex-col justify-between cursor-pointer transition-all " + (selectedGroupId === gs.group.id ? 'border-[#37003C] ring-2 ring-[#37003C]/15' : 'border-slate-200 hover:border-[#37003C]/40')}
            >
              <div>
                {/* Group Colored Header */}
                <div className="p-4 bg-[#240028] text-white flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-base text-[#1A001D] shadow"
                      style={{ backgroundColor: gs.group.color }}
                    >
                      #{gs.group.number}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-black text-base">Group {gs.group.number}</h3>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${gs.gradeColorClass}`}>
                          Grade {gs.grade} ({gs.multiplier.toFixed(2)}x)
                        </span>
                      </div>
                      <p className="text-[11px] text-purple-200">{gs.group.colorName} • {gs.members.length} Players</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(event) => { event.stopPropagation(); handleDisbandGroup(gs.group.id); }}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/10 hover:bg-red-500/80 text-purple-100 hover:text-white transition-colors"
                  >
                    Disband
                  </button>
                </div>

                {/* Members List */}
                <div className="p-4 space-y-2.5">
                  {gs.members.map((m) => (
                    <div key={m.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-2.5">
                        <ClubKitSVG clubCode={m.club} isGK={m.position === 'GKP'} size={34} />
                        <div>
                          <div className="text-sm font-bold text-[#240028]">{m.webName}</div>
                          <div className="text-[11px] text-slate-500 font-semibold">
                            {CLUBS[m.club].shortName} • {m.position} • £{m.price.toFixed(1)}m
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-[#37003C] tabular-nums">
                          {gs.isCaptain && simulateCaptainDnp ? 0 : m.gwPoints} pts
                        </div>
                        <div className="text-[10px] text-slate-400">Avg {m.formAvg}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Scoring Calculation Breakdown & C/VC Controls */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-white rounded-lg p-2 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Raw Sum</div>
                    <div className="text-sm font-black text-[#240028] tabular-nums">{gs.rawPoints}</div>
                    <div className="text-[10px] text-slate-400">Avg {gs.avgPoints.toFixed(1)}</div>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Graded</div>
                    <div className="text-sm font-black text-[#37003C] tabular-nums">{gs.gradedPoints}</div>
                    <div className="text-[10px] text-slate-400">×{gs.multiplier.toFixed(2)}</div>
                  </div>
                  <div className="bg-[#37003C] rounded-lg p-2 text-white">
                    <div className="text-[10px] font-bold text-purple-200 uppercase">Final Pts</div>
                    <div className="text-base font-black text-[#00FF87] tabular-nums">{gs.finalPoints}</div>
                    <div className="text-[10px] text-[#04F5FF]">
                      {gs.captainBonusApplied > 0 ? `+${gs.captainBonusApplied} Cap` : 'No Cap'}
                    </div>
                  </div>
                </div>

                {/* C / VC Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (viceCaptainGroupId === gs.group.id) setViceCaptainGroupId(captainGroupId);
                      setCaptainGroupId(gs.group.id);
                      addToast(`Group #${gs.group.number} set as Captain Group`, 'success');
                    }}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-black transition-colors ${
                      gs.isCaptain
                        ? 'bg-[#240028] text-[#00FF87] ring-2 ring-[#00FF87]'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-purple-50'
                    }`}
                  >
                    {gs.isCaptain ? '★ Captain Group (C)' : 'Set Captain (C)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (captainGroupId === gs.group.id) setCaptainGroupId(viceCaptainGroupId);
                      setViceCaptainGroupId(gs.group.id);
                      addToast(`Group #${gs.group.number} set as Vice-Captain Group`, 'info');
                    }}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-black transition-colors ${
                      gs.isViceCaptain
                        ? 'bg-slate-800 text-[#04F5FF] ring-2 ring-[#04F5FF]'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {gs.isViceCaptain ? (gs.vcActivated ? '⚡ VC Active!' : 'Vice-Captain (VC)') : 'Set VC'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Grading Scale Reference Table */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <h3 className="text-base font-black text-[#240028] mb-3">FTPL Group Grading & Captaincy Formula</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { grade: 'S', avg: '9.0+ avg', mult: '1.35x', cls: 'bg-amber-400 text-[#240028]' },
              { grade: 'A', avg: '7.0 – 8.9', mult: '1.20x', cls: 'bg-[#00FF87] text-[#240028]' },
              { grade: 'B', avg: '5.0 – 6.9', mult: '1.10x', cls: 'bg-[#04F5FF] text-[#240028]' },
              { grade: 'C', avg: '3.5 – 4.9', mult: '1.00x', cls: 'bg-slate-200 text-slate-800' },
              { grade: 'D', avg: '< 3.5 avg', mult: '0.85x', cls: 'bg-[#E90052] text-white' },
            ].map((tier) => (
              <div key={tier.grade} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                <div>
                  <span className={`text-xs font-black px-2 py-0.5 rounded-full ${tier.cls}`}>Grade {tier.grade}</span>
                  <div className="text-[11px] text-slate-500 mt-1 font-medium">{tier.avg}</div>
                </div>
                <span className="text-base font-black text-[#37003C]">{tier.mult}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-3">
            <strong>Captaincy Rule:</strong> Captaincy adds <code className="bg-slate-100 px-1.5 py-0.5 rounded font-bold text-[#37003C]">round(Raw Pre-Grading Points × 0.25)</code> after grading & bonus calculations. Vice-Captaincy stays inactive unless the Captain Group records 0 points (DNP).
          </p>
        </div>
      </div>
    );
  };

  // ============================================================================
  // SECTION 4: TRANSFERS MARKET (GROUP-PRESERVING REPLACEMENTS)
  // ============================================================================

  const renderTransfers = () => {
    const outPlayer = transferOutId ? playersMap[transferOutId] : null;
    const outGroup = outPlayer ? playerToGroupMap[outPlayer.id] : null;
    const availableAfterSale = outPlayer ? Number((budget + outPlayer.price).toFixed(1)) : budget;

    const filteredMarket = livePlayers.filter((p) => {
      if (p.isDemoFallback) return false;
      if (transferSearch && !p.name.toLowerCase().includes(transferSearch.toLowerCase()) && !p.webName.toLowerCase().includes(transferSearch.toLowerCase())) {
        return false;
      }
      if (transferClubFilter !== 'ALL' && p.club !== transferClubFilter) return false;
      if (transferPosFilter !== 'ALL' && p.position !== transferPosFilter) return false;
      return true;
    }).sort((a, b) => b[transferSort] - a[transferSort]);

    return (
      <div className="ftpl-transfers-page space-y-5">
        {/* Header Bar */}
        <div className="ftpl-page-heading bg-gradient-to-r from-[#37003C] to-[#240028] text-white rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black">Transfer Market</h1>
            <p className="text-xs text-purple-200 mt-0.5">
              Select a player in your Groups on the left, then pick a valid replacement on the right. Group structure & club rules are preserved automatically.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-white/10 rounded-xl px-4 py-2 text-center">
              <div className="text-[10px] uppercase font-bold text-purple-200">Free Transfers</div>
              <div className="text-lg font-black text-[#04F5FF]">{freeTransfers}</div>
            </div>
            <div className="bg-white/10 rounded-xl px-4 py-2 text-center">
              <div className="text-[10px] uppercase font-bold text-purple-200">In The Bank</div>
              <div className="text-lg font-black text-[#00FF87]">£{budget.toFixed(1)}m</div>
            </div>
            <div className="bg-[#1A001D] border border-[#00FF87]/40 rounded-xl px-4 py-2 text-center">
              <div className="text-[10px] uppercase font-bold text-purple-200">Max Spend</div>
              <div className="text-lg font-black text-amber-300">£{availableAfterSale.toFixed(1)}m</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Current Squad by Groups (Select Outgoing Player) */}
          <div className="xl:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
              <h2 className="text-base font-black text-[#240028] mb-3">1. Select Player to Replace (By Group)</h2>
              <div className="space-y-3">
                {groups.map((grp) => (
                  <div key={grp.id} className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="px-3 py-1.5 bg-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-5 h-5 rounded text-[10px] font-black flex items-center justify-center text-[#1A001D]"
                          style={{ backgroundColor: grp.color }}
                        >
                          #{grp.number}
                        </span>
                        <span className="text-xs font-bold text-[#240028]">Group {grp.number}</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-500">
                        Clubs: {grp.memberIds.map((id) => playersMap[id]?.club).join(', ')}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {grp.memberIds.map((pid) => {
                        const p = playersMap[pid];
                        if (!p) return null;
                        const isSelected = transferOutId === pid;
                        return (
                          <button
                            type="button"
                            key={pid}
                            onClick={() => {
                              setTransferOutId(pid);
                              setTransferPosFilter(p.position);
                            }}
                            className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors ${
                              isSelected ? 'bg-[#37003C] text-white' : 'hover:bg-purple-50 text-[#240028]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <ClubKitSVG clubCode={p.club} isGK={p.position === 'GKP'} size={28} />
                              <div>
                                <div className="text-xs font-bold">{p.webName}</div>
                                <div className={`text-[10px] ${isSelected ? 'text-purple-200' : 'text-slate-500'}`}>
                                  {p.club} • {p.position}
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-xs font-black">£{p.price.toFixed(1)}m</div>
                              <div className={`text-[10px] ${isSelected ? 'text-[#00FF87]' : 'text-slate-500'}`}>
                                {p.totalPoints} pts
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Transfer History */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
              <h3 className="text-sm font-black text-[#240028] mb-2.5">Transfer History</h3>
              <div className="space-y-2">
                {transferHistory.map((tr) => {
                  const pOut = playersMap[tr.outPlayerId];
                  const pIn = playersMap[tr.inPlayerId];
                  return (
                    <div key={tr.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-red-600">{pOut?.webName}</span>
                        <span className="mx-1.5 text-slate-400">→</span>
                        <span className="font-bold text-emerald-700">{pIn?.webName}</span>
                        <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-[#37003C]">
                          G#{tr.groupNumber}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 font-medium">{tr.timestamp}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Player Market */}
          <div className="xl:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-black text-[#240028]">
                2. Transfer Market {outPlayer ? `(Replacing ${outPlayer.webName} in G#${outGroup?.number})` : ''}
              </h2>
              {outPlayer && (
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-purple-100 text-[#37003C]">
                  Must be {outPlayer.position} • ≤ £{availableAfterSale.toFixed(1)}m
                </span>
              )}
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 mb-4">
              <div className="relative sm:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={transferSearch}
                  onChange={(e) => setTransferSearch(e.target.value)}
                  placeholder="Search player name..."
                  className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-slate-200 focus:border-[#37003C] outline-none"
                />
              </div>
              <select
                value={transferClubFilter}
                onChange={(e) => setTransferClubFilter(e.target.value)}
                className="px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-[#240028]"
              >
                <option value="ALL">All Clubs</option>
                {Object.values(CLUBS).map((c) => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
              <select
                value={transferSort}
                onChange={(e) => setTransferSort(e.target.value as typeof transferSort)}
                className="px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-[#240028]"
              >
                <option value="totalPoints">Sort: Total Pts</option>
                <option value="formAvg">Sort: Form</option>
                <option value="price">Sort: Price</option>
                <option value="gwPoints">Sort: GW{currentFplGameweek ?? '—'} Pts</option>
                <option value="ownership">Sort: Selected %</option>
              </select>
            </div>

            {/* Position Tabs */}
            <div className="flex items-center gap-1.5 mb-4">
              {(['ALL', 'GKP', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                <button
                  type="button"
                  key={pos}
                  onClick={() => setTransferPosFilter(pos)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors ${
                    transferPosFilter === pos
                      ? 'bg-[#37003C] text-[#00FF87]'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>

            {/* Market List */}
            <div className="overflow-x-auto max-h-[540px] overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#240028] text-white text-[10px] uppercase tracking-wider z-10">
                  <tr>
                    <th className="py-2.5 px-3">Player</th>
                    <th className="py-2.5 px-2">Pos</th>
                    <th className="py-2.5 px-2">Price</th>
                    <th className="py-2.5 px-2">Form</th>
                    <th className="py-2.5 px-2">Pts</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredMarket.map((p) => {
                    const inSquad = squadIds.includes(p.id);
                    const tooExpensive = outPlayer ? p.price > availableAfterSale : false;
                    const wrongPos = outPlayer ? p.position !== outPlayer.position : false;
                    const dupClubInGrp =
                      outGroup && outPlayer
                        ? outGroup.memberIds
                            .filter((id) => id !== outPlayer.id)
                            .map((id) => playersMap[id]?.club)
                            .includes(p.club)
                        : false;

                    return (
                      <tr key={p.id} className="hover:bg-purple-50/40">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <ClubKitSVG clubCode={p.club} isGK={p.position === 'GKP'} size={28} />
                            <div>
                              <div className="font-bold text-[#240028]">{p.webName}</div>
                              <div className="text-[10px] text-slate-500">
                                {p.club} • {p.ownership}% sel
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-bold text-slate-600">{p.position}</td>
                        <td className="py-2.5 px-2 font-black text-[#240028]">£{p.price.toFixed(1)}m</td>
                        <td className="py-2.5 px-2 font-bold text-emerald-700">{p.formAvg.toFixed(1)}</td>
                        <td className="py-2.5 px-2 font-black text-[#37003C]">{p.totalPoints}</td>
                        <td className="py-2.5 px-3 text-right">
                          {inSquad ? (
                            <span className="text-[10px] font-bold px-2 py-1 rounded bg-slate-100 text-slate-500">
                              In Squad
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleExecuteTransfer(p)}
                              disabled={wrongPos || tooExpensive || dupClubInGrp}
                              title={
                                wrongPos
                                  ? `Must match ${outPlayer?.position}`
                                  : dupClubInGrp
                                  ? `Group #${outGroup?.number} already has a ${p.club} player`
                                  : tooExpensive
                                  ? 'Over budget'
                                  : 'Sign player'
                              }
                              className="px-3 py-1 rounded-lg text-[11px] font-black bg-[#00FF87] text-[#240028] hover:bg-[#00e67a] disabled:bg-slate-200 disabled:text-slate-400 transition-colors"
                            >
                              {dupClubInGrp ? 'Club Dup' : tooExpensive ? 'Over £' : 'Sign'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // SECTION 5: LEAGUES
  // ============================================================================

  const renderLeagues = () => {
    const activeLeague = leagues.find((l) => l.id === activeLeagueId) || leagues[0];

    return (
      <div className="ftpl-leagues-page space-y-5">
        <div className="ftpl-page-heading bg-gradient-to-r from-[#37003C] to-[#240028] text-white rounded-2xl p-6 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black flex items-center gap-2">
              <Trophy className="w-6 h-6 text-[#00FF87]" /> FTPL Leagues & Standings
            </h1>
            <p className="text-xs text-purple-200 mt-1">
              Compete in Global, Private, and Public leagues. Live GW points update during active gameweeks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Active vs Completed GW Toggle */}
            <div className="flex items-center bg-[#1A001D] rounded-xl p-1 border border-purple-400/20">
              <button
                type="button"
                onClick={() => setGwStatusMode('active')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  gwStatusMode === 'active' ? 'bg-[#00FF87] text-[#240028]' : 'text-purple-200 hover:text-white'
                }`}
              >
                Active GW{currentFplGameweek ?? '—'} (Live)
              </button>
              <button
                type="button"
                onClick={() => setGwStatusMode('completed')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  gwStatusMode === 'completed' ? 'bg-[#04F5FF] text-[#240028]' : 'text-purple-200 hover:text-white'
                }`}
              >
                Post-GW{Math.max(0, (currentFplGameweek ?? 1) - 1)} (Completed)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCreateLeagueModal(true)}
              className="px-4 py-2 rounded-xl text-xs font-black bg-[#00FF87] text-[#240028] hover:bg-[#00e67a] flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Create / Join League
            </button>
          </div>
        </div>

        {/* League Selector Tabs */}
        <div className="flex flex-wrap gap-2">
          {leagues.map((lg) => (
            <button
              type="button"
              key={lg.id}
              onClick={() => setActiveLeagueId(lg.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 ${
                lg.id === activeLeague.id
                  ? 'bg-[#37003C] text-white border-[#37003C] shadow-md'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#37003C]/40'
              }`}
            >
              <span className="uppercase text-[9px] px-1.5 py-0.5 rounded bg-[#00FF87] text-[#240028] font-black">
                {lg.type}
              </span>
              {lg.name}
            </button>
          ))}
        </div>

        {/* Leaderboard Table */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-[#240028]">{activeLeague.name}</h2>
              <p className="text-xs text-slate-500">
                Showing {gwStatusMode === 'active' ? `Live GW${currentFplGameweek ?? '—'} Points (Active Gameweek)` : `Completed GW${Math.max(0, (currentFplGameweek ?? 1) - 1)} Points (Between Gameweeks)`}
                {activeLeague.code ? ` • Invite Code: ${activeLeague.code}` : ''}
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#240028] text-white text-[11px] uppercase tracking-wider">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Team & Manager</th>
                  <th className="py-3 px-4">Cap Group</th>
                  <th className="py-3 px-4 text-right">
                    {gwStatusMode === 'active' ? `GW${currentFplGameweek ?? '—'} (Live)` : `GW${Math.max(0, (currentFplGameweek ?? 1) - 1)} (Final)`}
                  </th>
                  <th className="py-3 px-4 text-right">Total Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {activeLeague.entries.map((entry) => {
                  const diff = entry.prevRank - entry.rank;
                  const shownGwPts = entry.isUser && gwStatusMode === 'active'
                    ? totalGroupGwPoints
                    : gwStatusMode === 'active'
                    ? entry.activeGwPoints
                    : entry.completedGwPoints;

                  return (
                    <tr
                      key={entry.username}
                      className={entry.isUser ? 'bg-emerald-50/70 font-semibold' : 'hover:bg-slate-50'}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-[#240028] w-5">{entry.rank}</span>
                          {diff > 0 && <ChevronUp className="w-4 h-4 text-emerald-600" />}
                          {diff < 0 && <ChevronDown className="w-4 h-4 text-red-500" />}
                          {diff === 0 && <span className="w-2 h-2 rounded-full bg-slate-300 ml-1" />}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#240028] flex items-center gap-2">
                          {entry.teamName}
                          {entry.isUser && (
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-[#37003C] text-[#00FF87]">
                              YOU
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{entry.username}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-black px-2 py-0.5 rounded-full bg-purple-100 text-[#37003C]">
                          Grade {entry.captainGroupGrade}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-black text-[#37003C] tabular-nums">
                        {shownGwPts}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-[#240028] tabular-nums">
                        {entry.totalPoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // SECTION 6: FIXTURES
  // ============================================================================

  const renderFixtures = () => {
    const matches = FIXTURES_DATA.filter((f) => f.gw === selectedFixtureGw);
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-[#37003C] to-[#240028] text-white rounded-2xl p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black">Fixtures & Results</h1>
            <p className="text-xs text-purple-200 mt-0.5">Match scores, live updates, and Fixture Difficulty Ratings (FDR 1–5)</p>
          </div>
          <div className="flex items-center gap-2 bg-[#1A001D] p-1.5 rounded-xl border border-purple-400/20">
            {Array.from({ length: 3 }, (_, index) => Math.max(1, (currentFplGameweek || 1) - 1 + index)).map((gw) => (
              <button
                type="button"
                key={gw}
                onClick={() => setSelectedFixtureGw(gw)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  selectedFixtureGw === gw ? 'bg-[#00FF87] text-[#240028]' : 'text-purple-200 hover:text-white'
                }`}
              >
                GW {gw} {gw === currentFplGameweek ? '• Live' : gw < (currentFplGameweek || 1) ? '• FT' : ''}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map((m) => {
            const isExpanded = expandedMatchId === m.id;
            return (
              <div
                key={m.id}
                onClick={() => setExpandedMatchId(isExpanded ? null : m.id)}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-[#37003C]/40 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between text-[11px] font-bold mb-3">
                  <span
                    className={`px-2 py-0.5 rounded-full ${
                      m.status === 'live'
                        ? 'bg-[#E90052] text-white animate-pulse'
                        : m.status === 'completed'
                        ? 'bg-slate-200 text-slate-700'
                        : 'bg-purple-100 text-[#37003C]'
                    }`}
                  >
                    {m.kickoff}
                  </span>
                  <span className="text-slate-400">Click for match events</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-1">
                    <ClubKitSVG clubCode={m.homeClub} size={36} />
                    <div>
                      <div className="text-sm font-black text-[#240028]">{CLUBS[m.homeClub].name}</div>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${getFdrBadgeClass(m.homeFdr)}`}>
                        FDR {m.homeFdr}
                      </span>
                    </div>
                  </div>

                  <div className="px-4 py-2 rounded-xl bg-[#240028] text-white font-black text-base tabular-nums min-w-[74px] text-center">
                    {m.homeScore !== undefined ? `${m.homeScore} - ${m.awayScore}` : 'vs'}
                  </div>

                  <div className="flex items-center justify-end gap-2.5 flex-1 text-right">
                    <div>
                      <div className="text-sm font-black text-[#240028]">{CLUBS[m.awayClub].name}</div>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${getFdrBadgeClass(m.awayFdr)}`}>
                        FDR {m.awayFdr}
                      </span>
                    </div>
                    <ClubKitSVG clubCode={m.awayClub} size={36} />
                  </div>
                </div>

                {isExpanded && m.events && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {m.events.map((ev, i) => (
                      <span key={i} className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                        {ev}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // ============================================================================
  // SECTION 7: STATISTICS
  // ============================================================================

  const renderStatistics = () => {
    const officialPlayers = livePlayers.filter((p) => !p.isDemoFallback);
    const topForm = [...officialPlayers].sort((a, b) => b.formAvg - a.formAvg).slice(0, 8);
    const goalLeader = [...officialPlayers].sort((a, b) => b.goals - a.goals)[0];
    const maxAssists = officialPlayers.reduce((max, player) => Math.max(max, player.assists), 0);
    const assistLeaders = officialPlayers.filter((player) => player.assists === maxAssists).slice(0, 3);
    const goalkeeperLeader = [...officialPlayers].filter((player) => player.position === 'GKP').sort((a, b) => b.cleanSheets - a.cleanSheets)[0];
    const tableLeader = liveStandings[0];
    const filteredStats = officialPlayers.filter((p) => {
      if (statsPosFilter !== 'ALL' && p.position !== statsPosFilter) return false;
      if (statsClubFilter !== 'ALL' && p.club !== statsClubFilter) return false;
      return true;
    }).sort((a, b) => b[statsSort] - a[statsSort]);

    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-[#37003C] to-[#240028] text-white rounded-2xl p-6 shadow-lg">
          <h1 className="text-2xl font-black">Player Statistics & Analytics</h1>
          <p className="text-xs text-purple-200 mt-1">ICT Index, Expected Goals (xG), Form trends, and season leaders</p>
        </div>

        {/* Stat leaders derived from the live official FPL player and fixture data */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Golden Boot Leader', player: goalLeader?.webName || 'Awaiting data', val: goalLeader ? `${goalLeader.goals} Goals` : '—', sub: goalLeader ? (CLUBS[goalLeader.club]?.shortName || goalLeader.club) : 'Official player stats' },
            { label: 'Playmaker Leaders', player: assistLeaders.map((player) => player.webName).join(' / ') || 'Awaiting data', val: officialPlayers.length ? `${maxAssists} Assists` : '—', sub: assistLeaders.map((player) => CLUBS[player.club]?.shortName || player.club).join(' • ') },
            { label: 'Golden Glove Leader', player: goalkeeperLeader?.webName || 'Awaiting data', val: goalkeeperLeader ? `${goalkeeperLeader.cleanSheets} Clean Sheets` : '—', sub: goalkeeperLeader ? (CLUBS[goalkeeperLeader.club]?.shortName || goalkeeperLeader.club) : 'Official goalkeeper stats' },
            { label: 'PL Table Leader', player: tableLeader ? (CLUBS[tableLeader.club]?.name || tableLeader.club) : 'Awaiting data', val: tableLeader ? `${tableLeader.pts} Pts (${tableLeader.gp} GP)` : '—', sub: tableLeader ? `${tableLeader.w}W ${tableLeader.d}D ${tableLeader.l}L • ${tableLeader.gd > 0 ? '+' : ''}${tableLeader.gd} GD` : 'Completed fixture table' },
          ].map((card) => (
            <div key={card.label} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
              <div className="text-[11px] font-bold uppercase text-slate-500">{card.label}</div>
              <div className="text-lg font-black text-[#240028] mt-1">{card.player}</div>
              <div className="text-xl font-black text-[#37003C] mt-0.5">{card.val}</div>
              <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">{card.sub}</div>
            </div>
          ))}
        </div>

        {/* Form Bar Chart */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <h2 className="text-base font-black text-[#240028] mb-3">Top 8 In-Form Players (5-GW Average)</h2>
          <div className="relative h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topForm} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="webName" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
                <Bar dataKey="formAvg" name="Form Avg" radius={[6, 6, 0, 0]}>
                  {topForm.map((entry, idx) => (
                    <Cell key={entry.id} fill={idx === 0 ? '#00FF87' : idx < 3 ? '#37003C' : '#6b21a8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Full Player Stats Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-1.5">
              {(['ALL', 'GKP', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                <button
                  type="button"
                  key={pos}
                  onClick={() => setStatsPosFilter(pos)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black ${
                    statsPosFilter === pos ? 'bg-[#37003C] text-[#00FF87]' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={statsClubFilter}
                onChange={(e) => setStatsClubFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200"
              >
                <option value="ALL">All Clubs</option>
                {Object.values(CLUBS).map((c) => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
              <select
                value={statsSort}
                onChange={(e) => setStatsSort(e.target.value as typeof statsSort)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200"
              >
                <option value="totalPoints">Sort: Total Pts</option>
                <option value="formAvg">Sort: Form</option>
                <option value="goals">Sort: Goals</option>
                <option value="assists">Sort: Assists</option>
                <option value="ictIndex">Sort: ICT Index</option>
                <option value="price">Sort: Price</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#240028] text-white uppercase">
                <tr>
                  <th className="py-2.5 px-3">Player</th>
                  <th className="py-2.5 px-2">Pos</th>
                  <th className="py-2.5 px-2">Price</th>
                  <th className="py-2.5 px-2">Pts</th>
                  <th className="py-2.5 px-2">Form</th>
                  <th className="py-2.5 px-2">G</th>
                  <th className="py-2.5 px-2">A</th>
                  <th className="py-2.5 px-2">xG</th>
                  <th className="py-2.5 px-2">xA</th>
                  <th className="py-2.5 px-2">ICT</th>
                  <th className="py-2.5 px-3 text-right">Sel %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStats.map((p) => (
                  <tr key={p.id} className="hover:bg-purple-50/40">
                    <td className="py-2 px-3 font-bold text-[#240028]">
                      {p.webName} <span className="text-slate-400 font-medium">({p.club})</span>
                    </td>
                    <td className="py-2 px-2 font-semibold">{p.position}</td>
                    <td className="py-2 px-2 font-bold">£{p.price.toFixed(1)}m</td>
                    <td className="py-2 px-2 font-black text-[#37003C]">{p.totalPoints}</td>
                    <td className="py-2 px-2 font-bold text-emerald-700">{p.formAvg.toFixed(1)}</td>
                    <td className="py-2 px-2">{p.goals}</td>
                    <td className="py-2 px-2">{p.assists}</td>
                    <td className="py-2 px-2">{p.xG.toFixed(1)}</td>
                    <td className="py-2 px-2">{p.xA.toFixed(1)}</td>
                    <td className="py-2 px-2">{p.ictIndex.toFixed(1)}</td>
                    <td className="py-2 px-3 text-right font-semibold">{p.ownership}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Premier League table calculated from official completed FPL fixtures */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#240028]">Premier League Standings</h2>
              <p className="text-xs text-slate-500">Calculated from completed official FPL fixtures • refreshed every 5 minutes</p>
            </div>
            <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-[#00FF87] text-[#240028]">
              {liveStandings.length ? 'Live fixture table' : 'Waiting for fixture data'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#240028] text-white uppercase">
                  <th className="py-2.5 px-3">Pos</th>
                  <th className="py-2.5 px-3">Club</th>
                  <th className="py-2.5 px-2 text-center">GP</th>
                  <th className="py-2.5 px-2 text-center">W</th>
                  <th className="py-2.5 px-2 text-center">D</th>
                  <th className="py-2.5 px-2 text-center">L</th>
                  <th className="py-2.5 px-2 text-center">GF</th>
                  <th className="py-2.5 px-2 text-center">GA</th>
                  <th className="py-2.5 px-2 text-center">GD</th>
                  <th className="py-2.5 px-3 text-right">Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {liveStandings.map((row) => (
                  <tr key={row.club} className={row.pos <= 4 ? 'bg-emerald-50/40' : row.pos >= 18 ? 'bg-red-50/40' : 'hover:bg-slate-50'}>
                    <td className="py-2 px-3 font-black text-[#240028]">{row.pos}</td>
                    <td className="py-2 px-3 font-bold text-[#240028] flex items-center gap-2">
                      <ClubKitSVG clubCode={row.club} size={22} />
                      <span>{CLUBS[row.club]?.name || row.club}</span>
                    </td>
                    <td className="py-2 px-2 text-center">{row.gp}</td>
                    <td className="py-2 px-2 text-center">{row.w}</td>
                    <td className="py-2 px-2 text-center">{row.d}</td>
                    <td className="py-2 px-2 text-center">{row.l}</td>
                    <td className="py-2 px-2 text-center">{row.gf}</td>
                    <td className="py-2 px-2 text-center">{row.ga}</td>
                    <td className="py-2 px-2 text-center font-semibold">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                    <td className="py-2 px-3 text-right font-black text-[#37003C]">{row.pts}</td>
                  </tr>
                ))}
                {!liveStandings.length && (
                  <tr><td colSpan={10} className="py-6 text-center text-slate-500">Official fixture data has not loaded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="px-4 py-2 text-[10px] text-slate-500 border-t border-slate-100">
            Note: this table is calculated from completed FPL fixtures. Any official points deductions not represented in the FPL fixture feed are not included.
          </p>
        </div>
      </div>
    );
  };

  // ============================================================================
  // SECTION 8: POINTS (GAMEWEEK BREAKDOWN)
  // ============================================================================

  const renderPoints = () => (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-[#37003C] to-[#240028] text-white rounded-2xl p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Gameweek {pointsGwSelector} Points Breakdown</h1>
          <p className="text-xs text-purple-200 mt-1">Individual match events + Group Grade & Captaincy multipliers</p>
        </div>
        <div className="flex items-center gap-2">
          {[13, 14, 15].map((gw) => (
            <button
              type="button"
              key={gw}
              onClick={() => setPointsGwSelector(gw)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                pointsGwSelector === gw ? 'bg-[#00FF87] text-[#240028]' : 'bg-white/10 text-white'
              }`}
            >
              GW {gw}
            </button>
          ))}
        </div>
      </div>

      {/* Points Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-[#37003C] text-white rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase text-purple-200">Final Grouped Score</div>
          <div className="text-3xl font-black text-[#00FF87] mt-1">
            {pointsGwSelector === 15 ? totalGroupGwPoints : pointsGwSelector === 14 ? 104 : 89}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-[11px] font-bold uppercase text-slate-500">Global Average</div>
          <div className="text-3xl font-black text-[#240028] mt-1">
            {pointsGwSelector === 15 ? 74 : pointsGwSelector === 14 ? 68 : 61}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-[11px] font-bold uppercase text-slate-500">Highest Score</div>
          <div className="text-3xl font-black text-[#240028] mt-1">
            {pointsGwSelector === 15 ? 149 : pointsGwSelector === 14 ? 132 : 121}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-[11px] font-bold uppercase text-slate-500">Grading Bonus Net</div>
          <div className="text-3xl font-black text-emerald-600 mt-1">
            +{pointsGwSelector === 15 ? totalGroupGwPoints - rawSquadGwPoints : 19}
          </div>
        </div>
      </div>

      {/* Group-by-Group Ledger */}
      <div className="space-y-4">
        {computedGroupScores.map((gs) => (
          <div key={gs.group.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span
                  className="px-2.5 py-1 rounded-lg text-xs font-black text-[#1A001D]"
                  style={{ backgroundColor: gs.group.color }}
                >
                  Group #{gs.group.number}
                </span>
                <span className={`text-xs font-black px-2.5 py-0.5 rounded-full ${gs.gradeColorClass}`}>
                  Grade {gs.grade} ({gs.multiplier.toFixed(2)}x)
                </span>
                {gs.isCaptain && (
                  <span className="text-xs font-black px-2 py-0.5 rounded-full bg-[#240028] text-[#00FF87]">
                    Captain (+{gs.captainBonusApplied} post-grade)
                  </span>
                )}
              </div>
              <div className="text-sm font-black text-[#37003C]">
                Raw {gs.rawPoints} → Final {gs.finalPoints} pts
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {gs.members.map((m) => (
                <div key={m.id} className="p-3 rounded-xl bg-slate-50 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#240028]">{m.webName}</div>
                    <div className="text-[11px] text-slate-500">{m.gwEvents}</div>
                  </div>
                  <span className="text-base font-black text-[#37003C]">{m.gwPoints}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // ============================================================================
  // SECTION 9: HISTORY, MEDALS & HALL OF FAME
  // ============================================================================

  const renderHistory = () => (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-[#37003C] to-[#240028] text-white rounded-2xl p-6 shadow-lg">
        <h1 className="text-2xl font-black">History, Medals & Hall of Fame</h1>
        <p className="text-xs text-purple-200 mt-1">Career trajectory and FTPL records • Historical figures shown here are demo records</p>
      </div>

      {/* Season Progression Chart */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
        <h2 className="text-base font-black text-[#240028] mb-3">FTPL Demo Season Points Progression</h2>
        <div className="relative h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={GW_HISTORY_CHART} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="gw" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '12px' }} />
              <Bar dataKey="user" name="Your GW Points" fill="#37003C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Medals & Records */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: 'GW15 S-Grade Master', desc: 'Captain Group hit 55 pts', icon: <Medal className="w-6 h-6 text-amber-400" />, badge: 'GOLD' },
          { title: 'Best Gameweek Score', desc: '131 pts in GW15', icon: <Zap className="w-6 h-6 text-[#00FF87]" />, badge: 'RECORD' },
          { title: 'GW12 Top 0.5% Finish', desc: 'Rank 31,400 globally', icon: <Star className="w-6 h-6 text-[#04F5FF]" />, badge: 'SILVER' },
          { title: '3x S-Grade Streak', desc: 'GW12, GW14, GW15', icon: <Award className="w-6 h-6 text-[#E90052]" />, badge: 'STREAK' },
        ].map((m) => (
          <div key={m.title} className="bg-[#240028] text-white rounded-2xl p-4 border border-purple-500/30 flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-white/10">{m.icon}</div>
            <div>
              <span className="text-[9px] font-black px-2 py-0.5 rounded bg-white/15 text-[#00FF87]">{m.badge}</span>
              <h3 className="text-sm font-black mt-1">{m.title}</h3>
              <p className="text-xs text-purple-200 mt-0.5">{m.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Hall of Fame */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center gap-2">
          <Crown className="w-5 h-5 text-amber-500" />
          <h2 className="text-base font-black text-[#240028]">FTPL Hall of Fame</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-600 text-[11px] uppercase">
                <th className="py-3 px-4">Season</th>
                <th className="py-3 px-4">Champion Team</th>
                <th className="py-3 px-4">Manager</th>
                <th className="py-3 px-4">Signature Group</th>
                <th className="py-3 px-4 text-right">Winning Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {HALL_OF_FAME.map((h) => (
                <tr key={h.season} className="hover:bg-purple-50/30">
                  <td className="py-3 px-4 font-black text-[#37003C]">{h.season}</td>
                  <td className="py-3 px-4 font-bold text-[#240028]">{h.teamName}</td>
                  <td className="py-3 px-4 text-slate-600">{h.champion} ({h.country})</td>
                  <td className="py-3 px-4 text-xs font-semibold text-slate-700">{h.bestGroup}</td>
                  <td className="py-3 px-4 text-right font-black text-emerald-700">{h.points.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  // ============================================================================
  // SECTION 10: PROFILE & CUSTOMISATION (WITH SEASON COOLDOWN)
  // ============================================================================

  const renderProfile = () => {
    const isLocked = profile.seasonCustomised;

    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-[#37003C] to-[#240028] text-white rounded-2xl p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <TeamBadgeSVG profile={draftProfile} size={72} />
            <div>
              <h1 className="text-2xl font-black">{draftProfile.teamName}</h1>
              <p className="text-xs text-purple-200">{draftProfile.username} • {draftProfile.region}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isLocked ? (
              <span className="px-3.5 py-2 rounded-xl bg-[#E90052] text-white text-xs font-black flex items-center gap-1.5">
                <Lock className="w-4 h-4" /> Locked (Season Cooldown Active)
              </span>
            ) : (
              <span className="px-3.5 py-2 rounded-xl bg-[#00FF87] text-[#240028] text-xs font-black flex items-center gap-1.5">
                <Unlock className="w-4 h-4" /> 1 Customisation Available (2026/27)
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Identity Form */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <h2 className="text-base font-black text-[#240028]">Manager & Club Identity</h2>
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">Unique Team Name</label>
              <input
                type="text"
                disabled={isLocked}
                value={draftProfile.teamName}
                onChange={(e) => setDraftProfile({ ...draftProfile, teamName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">Unique Username</label>
              <input
                type="text"
                disabled={isLocked}
                value={draftProfile.username}
                onChange={(e) => setDraftProfile({ ...draftProfile, username: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold disabled:bg-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Favourite Club</label>
                <select
                  disabled={isLocked}
                  value={draftProfile.favoriteClub}
                  onChange={(e) => setDraftProfile({ ...draftProfile, favoriteClub: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white disabled:bg-slate-100"
                >
                  {Object.values(CLUBS).map((c) => (
                    <option key={c.code} value={c.code}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Region</label>
                <input
                  type="text"
                  disabled={isLocked}
                  value={draftProfile.region}
                  onChange={(e) => setDraftProfile({ ...draftProfile, region: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold disabled:bg-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Badge Customiser */}
          <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <h2 className="text-base font-black text-[#240028]">Team Badge Customiser</h2>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1.5">Crest Shape</label>
              <div className="grid grid-cols-4 gap-2">
                {(['shield', 'hexagon', 'circle', 'diamond'] as const).map((shape) => (
                  <button
                    type="button"
                    disabled={isLocked}
                    key={shape}
                    onClick={() => setDraftProfile({ ...draftProfile, badgeShape: shape })}
                    className={`py-2 rounded-xl text-xs font-bold capitalize border ${
                      draftProfile.badgeShape === shape
                        ? 'bg-[#37003C] text-[#00FF87] border-[#37003C]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    } disabled:opacity-50`}
                  >
                    {shape}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1.5">Emblem Icon</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {(['bolt', 'crown', 'star', 'flame', 'target', 'shield'] as const).map((emb) => (
                  <button
                    type="button"
                    disabled={isLocked}
                    key={emb}
                    onClick={() => setDraftProfile({ ...draftProfile, badgeEmblem: emb })}
                    className={`py-2 rounded-xl text-xs font-bold capitalize border ${
                      draftProfile.badgeEmblem === emb
                        ? 'bg-[#37003C] text-[#00FF87] border-[#37003C]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    } disabled:opacity-50`}
                  >
                    {emb}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1.5">Primary Colour</label>
                <div className="flex flex-wrap gap-2">
                  {['#37003C', '#034694', '#C8102E', '#111827', '#065F46'].map((col) => (
                    <button
                      type="button"
                      disabled={isLocked}
                      key={col}
                      onClick={() => setDraftProfile({ ...draftProfile, badgePrimary: col })}
                      className={`w-7 h-7 rounded-full border-2 ${
                        draftProfile.badgePrimary === col ? 'border-[#04F5FF] scale-110' : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1.5">Accent Colour</label>
                <div className="flex flex-wrap gap-2">
                  {['#00FF87', '#04F5FF', '#FFD700', '#FFFFFF', '#FF5E99'].map((col) => (
                    <button
                      type="button"
                      disabled={isLocked}
                      key={col}
                      onClick={() => setDraftProfile({ ...draftProfile, badgeSecondary: col })}
                      className={`w-7 h-7 rounded-full border-2 ${
                        draftProfile.badgeSecondary === col ? 'border-[#37003C] scale-110' : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
              <button
                type="button"
                disabled={isLocked}
                onClick={handleSaveProfile}
                className="px-5 py-2.5 rounded-xl text-xs font-black bg-[#00FF87] text-[#240028] hover:bg-[#00e67a] disabled:bg-slate-200 disabled:text-slate-400"
              >
                {isLocked ? `Locked until 2027/28 (Saved ${profile.lastCustomisedDate})` : 'Save & Lock for 2026/27 Season'}
              </button>

              {isLocked && (
                <button
                  type="button"
                  onClick={handleResetCooldownDemo}
                  className="text-xs font-bold text-[#37003C] underline"
                >
                  Demo: Reset Cooldown
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER SHELL (FPL-INSPIRED TOP NAVIGATION + CONTENT + MODALS)
  // ============================================================================

  return (
    <div className="ftpl-shell min-h-screen bg-[#F4F5F7] text-slate-900 font-sans flex flex-col">
      {/* Top Club Strip (Subtle Official FPL Aesthetic) */}
      <div className="ftpl-utility-strip bg-[#1A001D] text-purple-200/80 text-[10px] py-1.5 px-4 hidden md:flex items-center justify-between border-b border-white/10">
        <span className="font-bold tracking-wider uppercase">
          FTPL Official Gaming Platform • Live FPL player and fixture feed • Updated {fplUpdatedAt ? new Date(fplUpdatedAt).toLocaleString() : 'when connected'}
        </span>
        <div className="flex items-center gap-2">
          {Object.keys(CLUBS).slice(0, 12).map((code) => (
            <span key={code} className="font-bold text-purple-300/70 hover:text-[#00FF87] cursor-default">
              {code}
            </span>
          ))}
        </div>
      </div>

      {/* Main Sticky Purple Header & Navigation */}
      <header className="ftpl-header sticky top-0 z-40 bg-gradient-to-r from-[#240028] via-[#37003C] to-[#240028] text-white shadow-lg border-b border-purple-500/25">
        <div className="ftpl-header-inner max-w-[1380px] mx-auto px-4">
          <div className="ftpl-brand-row flex items-center justify-between h-16">
            <div onClick={() => setActiveTab('home')} className="cursor-pointer">
              <FTPLLogo />
            </div>

            {/* Desktop 10-Section Nav */}
            <nav className="ftpl-nav hidden lg:flex items-center gap-1">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`ftpl-nav-btn relative px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                      active
                        ? 'bg-[#00FF87] text-[#240028] shadow-md shadow-[#00FF87]/20'
                        : 'text-purple-100 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-black px-1.5 rounded-full ${
                          active ? 'bg-[#240028] text-[#00FF87]' : 'bg-[#04F5FF] text-[#240028]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl bg-white/10 text-white"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="lg:hidden pb-4 grid grid-cols-2 sm:grid-cols-5 gap-2">
              {navItems.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 ${
                    activeTab === item.id ? 'bg-[#00FF87] text-[#240028]' : 'bg-white/10 text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      {fplStatus !== 'live' && (
        <div className="max-w-[1380px] mx-auto px-4 pt-3"><div className={`rounded-lg px-3 py-2 text-xs font-semibold ${fplStatus === 'error' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
          {fplStatus === 'loading' ? 'Connecting to official FPL data…' : fplStatus === 'error' ? 'FPL data is unavailable. Showing the bundled sample data until a successful refresh.' : 'FPL API unavailable. Showing the last successfully retrieved data.'}
        </div></div>
      )}
      {fplStatus === 'live' && <div className="max-w-[1380px] mx-auto px-4 pt-2 text-[10px] text-slate-500 text-right">
        Official FPL data • {currentFplGameweek ? `GW${currentFplGameweek}` : 'Gameweek pending'} • Updated {fplUpdatedAt ? new Date(fplUpdatedAt).toLocaleTimeString() : 'just now'}
      </div>}
      <main className="ftpl-main flex-1 max-w-[1380px] w-full mx-auto px-4 py-6">
        {activeTab === 'home' && renderHome()}
        {activeTab === 'my-team' && renderMyTeam()}
        {activeTab === 'transfers' && renderTransfers()}
        {activeTab === 'groups' && renderGroups()}
        {activeTab === 'leagues' && renderLeagues()}
        {activeTab === 'fixtures' && renderFixtures()}
        {activeTab === 'statistics' && renderStatistics()}
        {activeTab === 'points' && renderPoints()}
        {activeTab === 'history' && renderHistory()}
        {activeTab === 'profile' && renderProfile()}
      </main>

      {/* Footer */}
      <footer className="bg-[#1A001D] text-purple-200/70 py-5 px-4 text-xs border-t border-white/10">
        <div className="max-w-[1380px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-bold text-white">FTPL — Fantasy Team Premier League</span>
          <span>Original Group-Based Fantasy Football Platform • Live official FPL player and fixture data</span>
        </div>
      </footer>

      {/* Player Inspector Modal */}
      {inspectedPlayerId !== null && playersMap[inspectedPlayerId] && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
            {(() => {
              const p = playersMap[inspectedPlayerId];
              const grp = playerToGroupMap[p.id];
              const isStarter = starters.includes(p.id);
              return (
                <>
                  <div className="bg-gradient-to-r from-[#37003C] to-[#240028] text-white p-5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <ClubKitSVG clubCode={p.club} isGK={p.position === 'GKP'} size={52} />
                      <div>
                        <h3 className="text-lg font-black">{p.name}</h3>
                        <p className="text-xs text-purple-200">
                          {CLUBS[p.club].name} • {p.position} • £{p.price.toFixed(1)}m
                        </p>
                        {p.isDemoFallback && <p className="text-[10px] font-semibold text-amber-200">Demo placeholder — no matching current FPL record</p>}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectedPlayerId(null)}
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="p-5 space-y-4">
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-slate-50">
                        <div className="text-[10px] font-bold text-slate-500">GW{currentFplGameweek ?? '—'}</div>
                        <div className="text-base font-black text-[#37003C]">{p.gwPoints}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50">
                        <div className="text-[10px] font-bold text-slate-500">TOTAL</div>
                        <div className="text-base font-black text-[#240028]">{p.totalPoints}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50">
                        <div className="text-[10px] font-bold text-slate-500">FORM</div>
                        <div className="text-base font-black text-emerald-600">{p.formAvg.toFixed(1)}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50">
                        <div className="text-[10px] font-bold text-slate-500">GROUP</div>
                        <div className="text-base font-black text-[#37003C]">
                          {grp ? `G#${grp.number}` : '—'}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-bold text-slate-500 mb-1.5">Next 3 Fixtures</div>
                      <div className="grid grid-cols-3 gap-2">
                        {p.nextFixtures.map((f) => (
                          <div key={f.gw} className={`p-2 rounded-xl text-center text-xs font-black ${getFdrBadgeClass(f.fdr)}`}>
                            GW{f.gw}: {f.opponent} ({f.isHome ? 'H' : 'A'})
                          </div>
                        ))}
                      </div>
                    </div>

                    {isStarter && (
                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateCaptaincySelection({
                              captainPlayerId: p.id,
                              viceCaptainPlayerId: viceCaptainPlayerId === p.id ? captainPlayerId : viceCaptainPlayerId,
                            });
                            setInspectedPlayerId(null);
                            addToast(`${p.webName} named Pitch Captain (C)`, 'success');
                          }}
                          className="flex-1 py-2 rounded-xl text-xs font-black bg-[#37003C] text-[#00FF87]"
                        >
                          Make Captain (C)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateCaptaincySelection({
                              captainPlayerId: captainPlayerId === p.id ? viceCaptainPlayerId : captainPlayerId,
                              viceCaptainPlayerId: p.id,
                            });
                            setInspectedPlayerId(null);
                            addToast(`${p.webName} named Vice-Captain (VC)`, 'info');
                          }}
                          className="flex-1 py-2 rounded-xl text-xs font-black bg-slate-800 text-[#04F5FF]"
                        >
                          Make Vice-Captain (VC)
                        </button>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Create / Join Private League Modal */}
      {showCreateLeagueModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-[#240028]">Create or Join Private League</h3>
              <button type="button" onClick={() => setShowCreateLeagueModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-600">Create New Private League</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newLeagueName}
                  onChange={(e) => setNewLeagueName(e.target.value)}
                  placeholder="e.g. Weekend Warriors"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <button
                  type="button"
                  onClick={handleCreatePrivateLeague}
                  className="px-4 py-2 rounded-xl bg-[#00FF87] text-[#240028] text-xs font-black"
                >
                  Create
                </button>
              </div>
            </div>
            <div className="border-t border-slate-100 pt-4 space-y-2">
              <label className="text-xs font-bold text-slate-600">Join with Invite Code</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinLeagueCode}
                  onChange={(e) => setJoinLeagueCode(e.target.value)}
                  placeholder="e.g. FTPL-99X"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm uppercase"
                />
                <button
                  type="button"
                  onClick={handleJoinPrivateLeague}
                  className="px-4 py-2 rounded-xl bg-[#37003C] text-white text-xs font-black"
                >
                  Join
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2 border ${
              t.type === 'error'
                ? 'bg-[#E90052] text-white border-red-400'
                : t.type === 'info'
                ? 'bg-[#240028] text-[#04F5FF] border-[#04F5FF]/40'
                : 'bg-[#240028] text-[#00FF87] border-[#00FF87]/40'
            }`}
          >
            {t.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <Check className="w-4 h-4 shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
