(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};
  function measureBuild(mission, design) {
    const suppliedJointIds = new Set((mission.starter?.joints || []).map(joint => joint.id));
    const parts = design.parts.filter(part => !part.locked);
    const joints = design.joints.filter(joint => !suppliedJointIds.has(joint.id));
    const partCost = parts.reduce((total, part) => total + (S.partSpec(part)?.cost || 0), 0);
    const jointCost = joints.reduce((total, joint) => total + (S.jointCatalog[joint.type]?.cost || 0), 0);
    return { cost: Math.round(partCost + jointCost), partCount: parts.length, jointCount: joints.length };
  }

  function rateMission(mission, success, build, elapsed, diagnostics) {
    const costStar = success && Number.isFinite(mission.stars?.cost) && build.cost <= mission.stars.cost;
    const timeStar = success && Number.isFinite(mission.stars?.time) && elapsed <= mission.stars.time;

    return {
      ...build,
      ...diagnostics,
      success,
      elapsed,
      stars: success ? 1 + Number(costStar) + Number(timeStar) : 0,
      criteria: { completed: success, cost: costStar, time: timeStar }
    };
  }

  S.measureBuild = measureBuild;
  S.rateMission = rateMission;
}());
