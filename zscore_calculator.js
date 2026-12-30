function hitungZScoreAsimetris(nilaiUkur, ref) {
  const median = ref.median;
  let sd;
  if (nilaiUkur < median) {
    sd = median - ref.sd1neg;
  } else {
    sd = ref.sd1pos - median;
  }
  
  if (sd === 0) return 0;
  return (nilaiUkur - median) / sd;
}

module.exports = {
  hitungZScoreAsimetris
};
