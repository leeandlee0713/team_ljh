import { icons } from './icons.mjs';
export const icon = (n, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[n]}</svg>`;
export function face(i, size = 40) {
  const [bg, skin, hair, shirt] = [
    ['#ffcc9a', '#efad7e', '#432d2d', '#263554'],
    ['#a8c4f9', '#f1bb90', '#222436', '#334d89'],
    ['#d7c6f8', '#f2b085', '#5f3624', '#664780'],
    ['#93dacb', '#cc875f', '#262638', '#1f4d52'],
    ['#b6d7fa', '#ffd1ac', '#2e2430', '#344f75'],
    ['#ffd1c7', '#efb28d', '#382730', '#a85546'],
    ['#a7c8d5', '#f0b38c', '#dbdcdf', '#31404c'],
    ['#ffde8c', '#b5744b', '#3a2821', '#3d4556'],
  ][i] || ['#cfe0ff', '#ffd8b9', '#343451', '#395c9f'];
  const top = [
    'M11 24Q6 15 14 11L16 6L21 8Q30 0 38 9Q52 8 44 27L40 21L38 15Q30 22 16 17L14 25Z',
    'M10 23Q5 10 19 7Q36 -1 45 13L44 28L39 19L31 13Q25 21 15 20L13 27Z',
    'M12 26C4 22 5 17 10 15Q8 8 16 9Q18 2 25 6Q33 1 36 7Q47 7 45 17Q51 24 42 27L38 16Q27 21 17 16Z',
    'M10 23Q7 9 23 4Q47 1 44 26L40 20L37 15H16L13 25Z',
  ][i % 4];
  return `<svg width="${size}" height="${size}" class="face" viewBox="0 0 54 54" aria-hidden="true"><path fill="${bg}" d="M0 0h54v54H0z"/>
 <path fill="${shirt}" d="M2 56Q4 41 27 41Q50 41 52 56"/><path fill="${skin}" d="M21 35H33V44Q27 51 21 44Z"/><path fill="#562b22" opacity=".23" d="M21 38L33 38V41L21 45Z"/>
 <path fill="${skin}" d="M12 24C4 20 8 34 14 32Q17 43 27 43Q38 43 41 32C47 34 50 21 42 24Q43 9 27 9Q11 9 12 24Z"/>
 <path fill="${hair}" d="${top}"/>
 ${[0, 3, 6, 7].includes(i) ? `<path fill="${hair}" opacity=".87" d="M13 27Q17 37 22 33Q27 31 32 33Q38 37 41 27Q40 44 27 44Q14 44 13 27Z"/>` : ''}
 <path stroke="#392626" stroke-linecap="round" stroke-width="2" d="M17 23l5-1M32 22l5 1M20 26v1M34 26v1"/>
 <path stroke="#b06948" stroke-linecap="round" fill="none" d="M27 27l-1 4h2"/>
 <path stroke="${[0, 3, 6, 7].includes(i) ? 'white' : '#864635'}" stroke-width="1.4" stroke-linecap="round" fill="none" d="M24 35q3 2 6 0"/>
 ${[1, 5, 6].includes(i) ? '<path stroke="#242e4a" stroke-width="1.6" fill="none" d="M14 24h11q0 8-5 8t-6-8M29 24h11q0 8-5 8t-6-8M25 26h4"/>' : ''}</svg>`;
}
export const portraits = (crew) =>
  `<span class="faces">${crew
    .slice(0, 4)
    .map((c) => face(c.id, 32))
    .join('')}</span>`;
export function diagram(i = 0) {
  const color = ['#2153ce', '#e85e34', '#6852c4', '#028867', '#c28211', '#475774'][i];
  const mark = [
    'M14 27H56M48 20L56 27 48 34',
    'M13 19L27 27 13 35M41 19L55 27 41 35',
    'M17 16V38M27 16V38M37 16V38M48 16V38',
    'M53 27H12M20 19L12 27 20 35',
    'M12 35Q14 18 51 18M42 12L51 18 42 24',
    'M14 27H54M34 14V40',
  ][i];
  return `<svg class="diagram" viewBox="0 0 68 54" aria-hidden="true" style="color:${color}"><rect x="1" y="1" width="66" height="52" rx="12" fill="currentColor" opacity=".085"/><g stroke="currentColor" fill="none"><path opacity=".27" d="M9 10H59V44H9ZM34 10V44M9 18H17V36H9M59 18H51V36H59"/><circle cx="34" cy="27" r="8" opacity=".3"/><path d="${mark}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
}
