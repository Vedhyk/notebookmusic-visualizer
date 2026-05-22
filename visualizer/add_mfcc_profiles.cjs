const fs = require('fs');
let file = fs.readFileSync('functions/_shared/audioAnalysisEngine.ts', 'utf8');

const profiles = {
  'electronic / dance': '[180, 20, -10, 5, 2, -2, 0, 0, 0, 0, 0, 0, 0]',
  'hip-hop / bass-forward': '[170, 30, -5, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'pop / vocal-led': '[160, 10, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'rock / alternative': '[190, 5, -15, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'ambient / downtempo': '[120, 25, -5, -5, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'r&b / soul': '[150, 15, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'classical / orchestral': '[100, 40, -20, -5, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'jazz': '[130, 20, -5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'metal / hard-rock': '[200, 0, -25, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'country': '[140, 15, 10, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'singer-songwriter / acoustic': '[125, 20, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
  'lo-fi / chillhop': '[135, 35, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]',
};

for (const [label, mfccArray] of Object.entries(profiles)) {
  const regex = new RegExp(`(label:\\s*'${label}'[\\s\\S]*?vector:\\s*{[^}]+)(})`, 'g');
  file = file.replace(regex, `$1, mfcc: ${mfccArray} $2`);
  
  const regexWeight = new RegExp(`(label:\\s*'${label}'[\\s\\S]*?weights:\\s*{[^}]+)(})`, 'g');
  file = file.replace(regexWeight, `$1, mfcc: 0.15 $2`);
}

fs.writeFileSync('functions/_shared/audioAnalysisEngine.ts', file);
