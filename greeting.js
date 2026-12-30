(() => {
  const yearElement = document.getElementById('new-year');
  const params = new URLSearchParams(window.location.search);
  const requestedYear = Number(params.get('year'));
  const currentDate = new Date();
  const fallbackYear = currentDate.getMonth() === 11 ? currentDate.getFullYear() + 1 : currentDate.getFullYear();
  const year = Number.isInteger(requestedYear) && requestedYear >= 2020 && requestedYear <= 2200
    ? requestedYear
    : fallbackYear;

  yearElement.textContent = String(year);
  document.title = `С Новым ${year} годом!`;
})();
