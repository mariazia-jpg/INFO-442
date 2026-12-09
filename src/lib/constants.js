import { TOOL_CATALOG } from '../data/tools.js';

// Fixed option lists from the Requirements and the data model
// (What to Make, Size, Tool, Experience Level, Clothing Type).

export const CLOTHING_TYPES = ['T-shirt', 'Top', 'Pants', 'Skirt'];

export const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export const TOOLS = TOOL_CATALOG.map((tool) => tool.name);

/** Q1: what the user wants to make. Each project in projects.json has one of these as `makes`. */
export const MAKE_OPTIONS = ['Tote bag', 'Top', 'Skirt', 'Shorts', 'Scrunchie', 'Pouch'];

/** Q2: the clothing size the user usually wears. */
export const SIZES = ['XS', 'S', 'M', 'L', 'XL'];

/** The broad category stored on each project (the data model's Project Type). */
export const PROJECT_TYPES = ['Tops', 'Bags', 'Accessories', 'Shorts/Skirts'];

export const SUPPORTED_FILE_LABEL = 'JPG, PNG, HEIC';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const MIN_PASSWORD_LENGTH = 8;

/** The upcycling flow, in the order shown by the progress tracker (PT1). */
export const FLOW_STEPS = ['Upload', 'Identify', 'Preferences', 'Ideas'];
