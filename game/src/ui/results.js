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
      byId('result-kicker').textContent = mission.name;
      byId('result-title').textContent = result.success ? 'Contract complete' : 'Field test failed';
      byId('result-next').hidden = !result.success || !next;
      const stats = element('div', '', 'report-stats');
      stats.append(element('span', result.elapsed.toFixed(1) + ' s elapsed'), element('span', result.cost + ' cr spent'),
        element('span', result.topSpeed.toFixed(1) + ' m/s peak speed'), element('span', result.broken + ' failed joints'));
      const content = byId('result-content');
      content.replaceChildren();
      if (result.success) content.append(element('div', '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars), 'report-stars'));
      content.append(element('p', result.reason), stats);
      if (result.firstFailure) content.append(element('p', 'First failed joint · ' + result.firstFailure));
      openModal(dialog);
    };
  };
})(globalThis.SCRAPLINE);
