(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};
  const epsilon = 1e-7;

  function contains(zone, point) {
    return point.x >= zone.x && point.x <= zone.x + zone.w && point.y >= zone.y && point.y <= zone.y + zone.h;
  }

  function speed(body) {
    const velocity = body.getLinearVelocity();
    return Math.hypot(velocity.x, velocity.y);
  }

  function completeProgress(goal, label, required) {
    return { kind: goal.kind, label, current: 0, required, hold: 0, holdSec: goal.holdSec || 0, complete: false };
  }

  function holdTimeLeft(progress) {
    return Math.max(0, Math.ceil((progress.holdSec - progress.hold - epsilon) * 10) / 10).toFixed(1);
  }

  function demolitionSectionDown(goal, body) {
    return body.getPosition().y <= goal.belowY;
  }

  function demolitionRequired(goal, trackedCount) {
    return Math.max(1, Math.ceil(trackedCount * goal.share - epsilon));
  }

  function demolitionLabel(mission, goal, progress) {
    const total = progress?.required ?? demolitionRequired(goal,
      [...mission.props, ...(mission.starter?.parts || [])].filter(part => part.tag === goal.tag).length);
    // Show progress toward the requirement; extra sections past it still count but never read as "6 / 5".
    return `Sections down ${Math.min(progress?.current ?? 0, total)} / ${total}`;
  }

  function createJudge(mission, design) {
    const goals = mission.goals || [];
    const trackedParts = [...(mission.props || []), ...(mission.starter?.parts || [])];
    const totalJoints = new Set([...(mission.propJoints || []), ...design.joints].map(joint => joint.id)).size;
    const build = S.measureBuild(mission, design);
    const trackedByTag = new Map();
    for (const part of trackedParts) {
      if (!part.tag) continue;
      if (!trackedByTag.has(part.tag)) trackedByTag.set(part.tag, []);
      trackedByTag.get(part.tag).push(part.id);
    }

    const progress = goals.map(goal => {
      const trackedCount = trackedByTag.get(goal.tag)?.length || 0;
      const required = goal.kind === 'demolish' ? demolitionRequired(goal, trackedCount) : goal.count || 1;
      return completeProgress(goal, goal.label || goal.kind, required);
    });

    let elapsed = 0;
    let topSpeed = 0;
    let result = null;

    function taggedBodies(physics, tag) {
      return (trackedByTag.get(tag) || []).map(id => physics.bodies.get(id)).filter(Boolean);
    }

    function readGoal(goal, physics, progress) {
      const bodies = taggedBodies(physics, goal.tag);
      if (goal.kind === 'demolish') {
        return bodies.filter(body => demolitionSectionDown(goal, body)).length;
      }
      if (goal.kind === 'cross' && goal.cargoTag) {
        const load = taggedBodies(physics, goal.cargoTag);
        if (!load.length || !load.every(body => contains(goal.zone, body.getPosition()))) return 0;
      }
      const inside = bodies.filter(body => contains(goal.zone, body.getPosition()));
      if (goal.kind === 'deliver') progress.inZone = inside.length;
      if (goal.kind === 'cross') return inside.length;
      return inside.filter(body => speed(body) <= (goal.maxSpeed ?? 0.9)).length;
    }

    function lossReason(physics) {
      if (elapsed >= (mission.timeLimit ?? Infinity)) return 'The test window expired.';
      for (const [index, goal] of goals.entries()) {
        if (goal.kind === 'demolish') continue;
        if (goal.kind === 'cross' && physics.broken.length > (goal.maxBroken ?? Infinity)) {
          return 'Structural damage exceeds the inspection limit.';
        }

        const failY = mission.failY ?? -Infinity;
        const viable = body => body.getPosition().y >= failY;
        const bodies = taggedBodies(physics, goal.tag);
        if (bodies.filter(viable).length < progress[index].required) {
          return goal.kind === 'cross' ? 'The inspection cart fell below the recovery line.' : 'Required cargo fell below the recovery line.';
        }
        if (goal.cargoTag && taggedBodies(physics, goal.cargoTag).filter(viable).length < (trackedByTag.get(goal.cargoTag)?.length || 1)) {
          return 'The inspection load was lost.';
        }
      }
      return '';
    }

    function settle(success, reason, physics) {
      const broken = physics.broken.length;
      const first = physics.broken[0];
      result = S.rateMission(mission, success, build, elapsed, {
        reason,
        broken,
        firstFailure: first?.joint?.id || first?.data?.id || first?.id || (typeof first === 'string' ? first : null),
        topSpeed,
        integrity: totalJoints ? Math.max(0, 1 - broken / totalJoints) : 1,
        progress: progress.map(goal => ({ ...goal }))
      });
      S.emit?.(success ? 'mission:complete' : 'mission:failed', { result });
      return result;
    }

    function update(dt, physics) {
      if (result) return result;
      elapsed += dt;
      for (const body of physics.bodies.values()) topSpeed = Math.max(topSpeed, speed(body));
      if (!goals.length) return null;

      for (const [index, goal] of goals.entries()) {
        const item = progress[index];
        item.current = readGoal(goal, physics, item);
        const qualified = item.current >= item.required;
        item.hold = qualified ? Math.min(item.holdSec, item.hold + dt) : 0;
        item.complete = qualified && item.hold + epsilon >= item.holdSec;
      }

      const failure = lossReason(physics);
      if (failure) return settle(false, failure, physics);
      if (progress.every(item => item.complete)) return settle(true, 'Work order complete.', physics);
      return null;
    }

    return { update, progress, get elapsed() { return elapsed; }, get result() { return result; } };
  }

  Object.assign(S, { createJudge, holdTimeLeft, demolitionSectionDown, demolitionLabel });
}());
