const fs = require('fs');
const file = fs.readFileSync('functions/_shared/audioAnalysisEngine.ts', 'utf8');

// 1. Add mfcc to GenreReferenceProfile
let newFile = file.replace(
  '    vocal: number;\n  };\n  weights: {\n',
  '    vocal: number;\n    mfcc?: number[];\n  };\n  weights: {\n'
);
newFile = newFile.replace(
  '    vocal: number;\n  };\n};\n',
  '    vocal: number;\n    mfcc?: number;\n  };\n};\n'
);

// 2. Add cosineSimilarity and mfccSimilarity
const simFunctions = `
const cosineSimilarity = (a: number[], b: number[]) => {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
};

const mfccSimilarity = (measured: number[], reference: number[]) => {
  // Compare shape ignoring MFCC0 (overall energy)
  const a = measured.slice(1);
  const b = reference.slice(1);
  const sim = cosineSimilarity(a, b);
  // Map [-1, 1] to [0, 1] 
  return clamp((sim + 1) / 2);
};

const scoreGenreReferenceProfiles = (
`;
newFile = newFile.replace('const scoreGenreReferenceProfiles = (\n', simFunctions);

// 3. Update scoreGenreReferenceProfiles to use MFCC
const scoringLogic = `
      let totalWeight = profile.weights.tempo + profile.weights.energy + profile.weights.danceability + profile.weights.bass + profile.weights.brightness + profile.weights.dynamics + profile.weights.vocal;
      let weightedScore =
        tempoMatch * profile.weights.tempo +
        featureSimilarity(measured.energy, profile.vector.energy) * profile.weights.energy +
        featureSimilarity(measured.danceability, profile.vector.danceability) * profile.weights.danceability +
        featureSimilarity(measured.bass, profile.vector.bass) * profile.weights.bass +
        featureSimilarity(measured.brightness, profile.vector.brightness) * profile.weights.brightness +
        featureSimilarity(measured.dynamics, profile.vector.dynamics) * profile.weights.dynamics +
        featureSimilarity(measured.vocal, profile.vector.vocal, 0.5) * profile.weights.vocal;

      if (profile.vector.mfcc && profile.weights.mfcc) {
        const mfccSim = mfccSimilarity(features.mfcc, profile.vector.mfcc);
        weightedScore += mfccSim * profile.weights.mfcc;
        totalWeight += profile.weights.mfcc;
      }
      weightedScore /= totalWeight;
`;

// Replace the old weightedScore calculation
newFile = newFile.replace(
  /const weightedScore =[\s\S]*?featureSimilarity\(measured\.vocal, profile\.vector\.vocal, 0\.5\) \* profile\.weights\.vocal;/g,
  scoringLogic.trim()
);

fs.writeFileSync('functions/_shared/audioAnalysisEngine.ts', newFile);
