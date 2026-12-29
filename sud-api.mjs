const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const natural = value => Number.isSafeInteger(value) && value >= 0;
const fields = new Set([
  'version','moduleId','theme','fontScale','streakDays','lastActiveDate','dailyGoal',
  'dailyAnsweredCount','dailyAnsweredDate','completedArticles','completedTopics',
  'completedScenarios','answers','bookmarks','notes','examHistory','bestBlitzScore','updatedAt'
]);
function safe(value, depth = 0) {
  if (depth > 8) return false;
  if (value === null || typeof value === 'boolean' || natural(value)) return true;
  if (typeof value === 'string') return value.length <= 4096;
  if (Array.isArray(value)) return value.length <= 2048 && value.every(item => safe(item, depth + 1));
  return object(value) && Object.entries(value).every(([key, entry]) =>
    key.length <= 120 && !['__proto__','constructor','prototype'].includes(key) && safe(entry, depth + 1));
}
export function validSud(value) {
  return object(value) && value.moduleId === 'sud' && natural(value.version) &&
    ['light','dark'].includes(value.theme) && object(value.answers) &&
    Object.keys(value.answers).length <= 512 && Array.isArray(value.examHistory) &&
    Object.keys(value).every(key => fields.has(key)) && safe(value) &&
    Object.values(value.answers).every(answer => object(answer) && typeof answer.itemId === 'string' &&
      typeof answer.correct === 'boolean' && natural(answer.attempts) && natural(answer.wrongCount));
}
