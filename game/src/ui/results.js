(function (S) {
  'use strict';

  const { byId, element } = S.dom;
  S.createResults = function (openModal, rebuild, nextContract) {
    const dialog = byId('result-dialog');
    let next = null;
    byId('close-result').addEventListener('click', () => dialog.close());
    byId('result-build').addEventListener('click', () => { dialog.close(); rebuild(); });
    byId('result-next').addEventListener('click', () => { dialog.close(); if (next) nextContract(next); });

    return function (mission, result, following) {
      next = following;
      dialog.dataset.outcome = result.success ? 'success' : 'failure';
      byId('result-kicker').textContent = mission.name;
      byId('result-title').textContent = result.success ? 'CONTRACT COMPLETE' : 'Field test failed';
      const stars = byId('result-stars');
      stars.hidden = !result.success;
      stars.textContent = '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars);
      stars.setAttribute('aria-label', result.stars + ' out of 3 stars');
      byId('result-next').hidden = !result.success || !next;
      const stats = element('div', '', 'report-stats');
      stats.append(element('span', result.elapsed.toFixed(1) + ' s elapsed'), element('span', result.cost + ' cr spent'),
        element('span', result.topSpeed.toFixed(1) + ' m/s peak speed'), element('span', result.broken + ' failed joints'));
      const content = byId('result-content');
      content.replaceChildren();
      if (!result.success) content.append(element('p', result.reason));
      content.append(stats);
      if (result.firstFailure) content.append(element('p', 'First failed joint · ' + result.firstFailure));
      openModal(dialog);
    };
  };
})(globalThis.SCRAPLINE);
