/**
 * Dropdown Maker — Figma Plugin
 *
 * Variant matrix (N options → 2*(N+1) variants):
 *   Dropdown=false, State=Default        ← closed, shows placeholder
 *   Dropdown=true,  State=Default        ← open, nothing selected
 *   Dropdown=false, State=<Option>       ← closed, shows selected value
 *   Dropdown=true,  State=<Option>       ← open, that option checked
 *
 * Optional component sets (toggles in Advanced panel):
 *   Checkbox   → State=Empty / State=Filled      (ON_CLICK toggle)
 *   Option Row → Hover=false / Hover=true         (WHILE_HOVERING swap)
 *
 * Prototype wiring:
 *   Closed[S]      → click → Open[S]
 *   Open[S] header → click → Closed[S]
 *   Open[S] opt[i] → click → Closed[options[i]]
 *   Open[S] clear  → click → Closed[Default]
 */

figma.showUI(__html__, { width: 360, height: 468, themeColors: true });

figma.ui.onmessage = async (msg) => {
  if (msg.type !== 'create') return;

  var label = msg.label;
  var placeholder = msg.placeholder;
  var options = msg.options;

  var raw = msg.settings || {};
  var s = {
    labelStyle:       raw.labelStyle        || 'outside',
    fontFamily:       raw.fontFamily        || 'Inter',
    cornerRadius:     raw.cornerRadius != null ? raw.cornerRadius : 4,
    boxHeight:        raw.boxHeight         || 0,
    labelFontSize:    raw.labelFontSize     || 11,
    labelFontWeight:  raw.labelFontWeight   || 'Regular',
    optionsFontSize:  raw.optionsFontSize   || 14,
    optionsFontWeight:raw.optionsFontWeight || 'Regular',
    labelColor:       raw.labelColor        || '#787878',
    valueColor:       raw.valueColor        || '#222222',
    placeholderColor: raw.placeholderColor  || '#787878',
    hoverColor:       raw.hoverColor        || '#F2F2F8',
    showCheckbox:     raw.showCheckbox      === true,
    selectionDisplay: raw.selectionDisplay  || 'text',
    showClearButton:  raw.showClearButton   === true,
    genCheckboxSet:   raw.genCheckboxSet    === true,
    genHoverRows:     raw.genHoverRows      === true,
  };

  try {
    var neededStyles = ['Regular'];
    if (neededStyles.indexOf(s.labelFontWeight) === -1) neededStyles.push(s.labelFontWeight);
    if (neededStyles.indexOf(s.optionsFontWeight) === -1) neededStyles.push(s.optionsFontWeight);

    var font = await loadFont(s.fontFamily, neededStyles);
    var result = await buildDropdown(label, placeholder, options, font, s);

    var vb = figma.viewport.bounds;
    result.set.x = vb.x + 40;
    result.set.y = vb.y + 40;

    var rightEdge = result.set.x + result.set.width + 60;

    if (result.cbSet) {
      result.cbSet.set.x = rightEdge;
      result.cbSet.set.y = result.set.y;
      rightEdge = result.cbSet.set.x + result.cbSet.set.width + 60;
    }

    if (result.rowSet) {
      result.rowSet.set.x = rightEdge;
      result.rowSet.set.y = result.set.y;
    }

    var inst = result.set.defaultVariant.createInstance();
    inst.x = figma.viewport.center.x - inst.width / 2;
    inst.y = figma.viewport.center.y - inst.height / 2;
    figma.currentPage.appendChild(inst);

    figma.currentPage.selection = [inst];
    figma.viewport.scrollAndZoomIntoView([inst]);

    var extra = [];
    if (result.cbSet) extra.push('Checkbox');
    if (result.rowSet) extra.push('Option Row');
    var suffix = extra.length ? ' + ' + extra.join(' + ') : '';
    figma.notify('✅ Dropdown (' + options.length + ' options)' + suffix + ' ready!');
    figma.closePlugin();
  } catch (err) {
    console.error('[Dropdown Maker]', err);
    figma.ui.postMessage({ type: 'error', text: err.message });
  }
};

// ─── Font ──────────────────────────────────────────────────────────────────────

async function loadFont(preferred, styles) {
  var families = [preferred, 'Inter', 'Roboto', 'Helvetica', 'Helvetica Neue', 'SF Pro Text', 'Arial'];
  var seen = {};
  var unique = [];
  for (var i = 0; i < families.length; i++) {
    if (families[i] && !seen[families[i]]) {
      seen[families[i]] = true;
      unique.push(families[i]);
    }
  }

  for (var fi = 0; fi < unique.length; fi++) {
    try {
      for (var si = 0; si < styles.length; si++) {
        await figma.loadFontAsync({ family: unique[fi], style: styles[si] });
      }
      return unique[fi];
    } catch (_e) { /* try next family */ }
  }
  throw new Error('No font available. Make sure the selected font or Inter/Roboto is installed.');
}

// ─── Checkbox Component Set ─────────────────────────────────────────────────────

async function buildCheckboxSet(C) {
  var SIZE = 14;

  // State=Empty
  var empty = figma.createComponent();
  empty.name = 'State=Empty';
  empty.resize(SIZE, SIZE);
  empty.fills = [];
  empty.clipsContent = false;

  var eBg = figma.createRectangle();
  eBg.resize(SIZE, SIZE);
  eBg.cornerRadius = 3;
  eBg.fills = [solid(C.white)];
  eBg.strokes = [solid(C.border)];
  eBg.strokeWeight = 1;
  empty.appendChild(eBg);

  // State=Filled
  var filled = figma.createComponent();
  filled.name = 'State=Filled';
  filled.resize(SIZE, SIZE);
  filled.fills = [];
  filled.clipsContent = false;

  var fBg = figma.createRectangle();
  fBg.resize(SIZE, SIZE);
  fBg.cornerRadius = 3;
  fBg.fills = [solid(C.accent)];
  filled.appendChild(fBg);

  var ck = figma.createVector();
  ck.vectorPaths = [{ windingRule: 'NONE', data: 'M 3 7 L 6 10 L 11 4' }];
  ck.fills = [];
  ck.strokes = [solid(C.white)];
  ck.strokeWeight = 1.5;
  ck.strokeCap = 'ROUND';
  ck.strokeJoin = 'ROUND';
  filled.appendChild(ck);

  figma.currentPage.appendChild(empty);
  figma.currentPage.appendChild(filled);

  var set = figma.combineAsVariants([empty, filled], figma.currentPage);
  set.name = 'Checkbox';
  set.fills = [solid(C.wrap)];
  set.layoutMode = 'HORIZONTAL';
  set.primaryAxisSizingMode = 'AUTO';
  set.counterAxisSizingMode = 'AUTO';
  set.paddingLeft = set.paddingRight = set.paddingTop = set.paddingBottom = 24;
  set.itemSpacing = 20;

  await wire(empty, filled.id);
  await wire(filled, empty.id);

  return { set: set, empty: empty, filled: filled };
}

// ─── Hover Row Component Set ────────────────────────────────────────────────────

async function buildHoverRowSet(W, PX, C, s, font, cbSet) {
  var hoverBg = hexToRgb(s.hoverColor);

  function makeRowVariant(variantName, bgColor) {
    var row = figma.createComponent();
    row.name = variantName;
    row.resize(W, 40);
    row.layoutMode = 'HORIZONTAL';
    row.primaryAxisSizingMode = 'FIXED';
    row.counterAxisSizingMode = 'AUTO';
    row.counterAxisAlignItems = 'CENTER';
    row.paddingLeft = row.paddingRight = PX;
    row.paddingTop = row.paddingBottom = 10;
    row.itemSpacing = 10;
    row.fills = [solid(bgColor)];

    if (s.showCheckbox && cbSet) {
      var cbInst = cbSet.empty.createInstance();
      cbInst.name = 'checkbox';
      row.appendChild(cbInst);
    }

    var t = mkText('Option', s.optionsFontSize, C.value, font, s.optionsFontWeight);
    t.name = '_optText';
    t.layoutGrow = 1;
    t.textAutoResize = 'HEIGHT';
    row.appendChild(t);

    return row;
  }

  var normal = makeRowVariant('Hover=false', C.bg);
  var hovered = makeRowVariant('Hover=true', hoverBg);

  figma.currentPage.appendChild(normal);
  figma.currentPage.appendChild(hovered);

  var set = figma.combineAsVariants([normal, hovered], figma.currentPage);
  set.name = 'Option Row';
  set.fills = [solid(C.wrap)];
  set.layoutMode = 'VERTICAL';
  set.primaryAxisSizingMode = 'AUTO';
  set.counterAxisSizingMode = 'AUTO';
  set.paddingLeft = set.paddingRight = set.paddingTop = set.paddingBottom = 24;
  set.itemSpacing = 12;

  // Wire ON_HOVER on the component for standalone preview
  await setReactions(normal, [{
    trigger: { type: 'ON_HOVER' },
    actions: [{
      type: 'NODE',
      destinationId: hovered.id,
      navigation: 'CHANGE_TO',
      transition: null,
      preserveScrollPosition: false,
    }]
  }]);

  return { set: set, normal: normal, hovered: hovered };
}

// ─── Builder ───────────────────────────────────────────────────────────────────

async function buildDropdown(label, ph, options, font, s) {
  var W  = 260;
  var PX = 16;
  var R  = s.cornerRadius;

  var isOutside = s.labelStyle === 'outside';

  var PY;
  if (s.boxHeight > 0) {
    var contentH = isOutside
      ? s.optionsFontSize * 1.5
      : (s.labelFontSize * 1.5 + s.optionsFontSize * 1.5 + 2);
    PY = Math.max(4, Math.round((s.boxHeight - contentH) / 2));
  } else {
    PY = 12;
  }

  var C = {
    bg:     { r: 1,    g: 1,    b: 1    },
    panel:  { r: 0.98, g: 0.98, b: 0.98 },
    border: { r: 0.82, g: 0.82, b: 0.82 },
    line:   { r: 0.91, g: 0.91, b: 0.91 },
    label:  hexToRgb(s.labelColor),
    value:  hexToRgb(s.valueColor),
    ph:     hexToRgb(s.placeholderColor),
    red:    { r: 0.78, g: 0.2,  b: 0.2  },
    accent: { r: 0.48, g: 0.38, b: 1    },
    white:  { r: 1,    g: 1,    b: 1    },
    wrap:   { r: 0.96, g: 0.96, b: 0.96 },
  };

  // ── Build extra component sets if requested ─────────────────────────────────

  var cbSet = null;
  var rowSet = null;

  var needCbSet = s.genCheckboxSet || (s.genHoverRows && s.showCheckbox);
  if (needCbSet) {
    cbSet = await buildCheckboxSet(C);
  }

  if (s.genHoverRows) {
    rowSet = await buildHoverRowSet(W, PX, C, s, font, cbSet);
  }

  // ── Dropdown variants ───────────────────────────────────────────────────────

  var states = ['Default'];
  for (var i = 0; i < options.length; i++) states.push(options[i]);

  var closedMap = {};
  var openedMap = {};
  var allComps  = [];

  for (var si = 0; si < states.length; si++) {
    var st     = states[si];
    var isDef  = (st === 'Default');
    var val    = isDef ? ph : st;
    var selIdx = isDef ? -1 : options.indexOf(st);
    var valColor = isDef ? C.ph : C.value;
    var useChip  = s.showCheckbox && s.selectionDisplay === 'chips' && !isDef;

    // ── CLOSED ─────────────────────────────────────────────────────────────────

    var cl = figma.createComponent();
    cl.name = 'Dropdown=false, State=' + st;

    if (isOutside) {
      cl.resize(W, 60);
      cl.layoutMode            = 'VERTICAL';
      cl.primaryAxisSizingMode = 'AUTO';
      cl.counterAxisSizingMode = 'FIXED';
      cl.itemSpacing  = 4;
      cl.fills        = [];
      cl.clipsContent = false;

      var clLbl = mkText(label, s.labelFontSize, C.label, font, s.labelFontWeight);
      clLbl.name = '_label';
      fillH(clLbl);
      clLbl.textAutoResize = 'HEIGHT';
      cl.appendChild(clLbl);

      var clBox = figma.createFrame();
      clBox.name = '_box';
      clBox.layoutMode            = 'HORIZONTAL';
      clBox.primaryAxisSizingMode = 'FIXED';
      clBox.counterAxisSizingMode = 'AUTO';
      clBox.counterAxisAlignItems = 'CENTER';
      fillH(clBox);
      clBox.paddingLeft  = clBox.paddingRight = PX;
      clBox.paddingTop   = clBox.paddingBottom = PY;
      clBox.itemSpacing  = 8;
      clBox.fills        = [solid(C.bg)];
      clBox.strokes      = [solid(C.border)];
      clBox.strokeWeight = 1;
      clBox.cornerRadius = R;
      clBox.clipsContent = true;
      cl.appendChild(clBox);

      if (useChip) {
        var clChipWrap = mkValueWrap(mkChip(val, font, C, s));
        clBox.appendChild(clChipWrap);
      } else {
        var clVal = mkText(val, s.optionsFontSize, valColor, font, s.optionsFontWeight);
        clVal.layoutGrow     = 1;
        clVal.textAutoResize = 'HEIGHT';
        clBox.appendChild(clVal);
      }
      clBox.appendChild(mkChevron('down', C.label));

    } else {
      cl.resize(W, 60);
      cl.layoutMode            = 'HORIZONTAL';
      cl.primaryAxisSizingMode = 'FIXED';
      cl.counterAxisSizingMode = 'AUTO';
      cl.counterAxisAlignItems = 'CENTER';
      cl.paddingLeft  = cl.paddingRight = PX;
      cl.paddingTop   = cl.paddingBottom = PY;
      cl.itemSpacing  = 8;
      cl.fills        = [solid(C.bg)];
      cl.strokes      = [solid(C.border)];
      cl.strokeWeight = 1;
      cl.cornerRadius = R;
      cl.clipsContent = true;

      var clTB = mkTextBlock(label, val, font, C, s, valColor, useChip);
      clTB.layoutGrow = 1;
      cl.appendChild(clTB);
      cl.appendChild(mkChevron('down', C.label));
    }

    closedMap[st] = cl;
    allComps.push(cl);

    // ── OPEN ───────────────────────────────────────────────────────────────────

    var op = figma.createComponent();
    op.name = 'Dropdown=true, State=' + st;

    var opContainer;

    if (isOutside) {
      op.resize(W, 400);
      op.layoutMode            = 'VERTICAL';
      op.primaryAxisSizingMode = 'AUTO';
      op.counterAxisSizingMode = 'FIXED';
      op.itemSpacing  = 4;
      op.fills        = [];
      op.clipsContent = false;

      var opLbl = mkText(label, s.labelFontSize, C.label, font, s.labelFontWeight);
      opLbl.name = '_label';
      fillH(opLbl);
      opLbl.textAutoResize = 'HEIGHT';
      op.appendChild(opLbl);

      opContainer = figma.createFrame();
      opContainer.name = '_mainBox';
      opContainer.resize(W, 400);
      opContainer.layoutMode            = 'VERTICAL';
      opContainer.primaryAxisSizingMode = 'AUTO';
      opContainer.counterAxisSizingMode = 'FIXED';
      fillH(opContainer);
      opContainer.itemSpacing  = 0;
      opContainer.fills        = [solid(C.bg)];
      opContainer.strokes      = [solid(C.border)];
      opContainer.strokeWeight = 1;
      opContainer.cornerRadius = R;
      opContainer.clipsContent = true;
      op.appendChild(opContainer);

    } else {
      op.resize(W, 400);
      op.layoutMode            = 'VERTICAL';
      op.primaryAxisSizingMode = 'AUTO';
      op.counterAxisSizingMode = 'FIXED';
      op.itemSpacing  = 0;
      op.fills        = [solid(C.bg)];
      op.strokes      = [solid(C.border)];
      op.strokeWeight = 1;
      op.cornerRadius = R;
      op.clipsContent = true;

      opContainer = op;
    }

    // Header
    var hdr = figma.createFrame();
    hdr.name = '_header';
    hdr.resize(W, 60);
    hdr.layoutMode            = 'HORIZONTAL';
    hdr.primaryAxisSizingMode = 'FIXED';
    hdr.counterAxisSizingMode = 'AUTO';
    hdr.counterAxisAlignItems = 'CENTER';
    fillH(hdr);
    hdr.paddingLeft  = hdr.paddingRight = PX;
    hdr.paddingTop   = hdr.paddingBottom = PY;
    hdr.itemSpacing  = 8;
    hdr.fills = [solid(C.bg)];
    opContainer.appendChild(hdr);

    if (isOutside) {
      if (useChip) {
        hdr.appendChild(mkValueWrap(mkChip(val, font, C, s)));
      } else {
        var hdrVal = mkText(val, s.optionsFontSize, valColor, font, s.optionsFontWeight);
        hdrVal.layoutGrow     = 1;
        hdrVal.textAutoResize = 'HEIGHT';
        hdr.appendChild(hdrVal);
      }
    } else {
      var hdrTB = mkTextBlock(label, val, font, C, s, valColor, useChip);
      hdrTB.layoutGrow = 1;
      hdr.appendChild(hdrTB);
    }
    hdr.appendChild(mkChevron('up', C.label));

    // Divider
    var dv = figma.createRectangle();
    dv.name = '_divider';
    dv.resize(W, 1);
    fillH(dv);
    dv.fills = [solid(C.line)];
    opContainer.appendChild(dv);

    // Options wrapper
    var ow = figma.createFrame();
    ow.name = '_options';
    ow.resize(W, 40);
    ow.layoutMode            = 'VERTICAL';
    ow.primaryAxisSizingMode = 'AUTO';
    ow.counterAxisSizingMode = 'FIXED';
    fillH(ow);
    ow.itemSpacing   = 1;
    ow.fills = [solid(C.line)];
    opContainer.appendChild(ow);

    // Populate option rows
    if (rowSet) {
      for (var oi = 0; oi < options.length; oi++) {
        var rowInst = rowSet.normal.createInstance();
        rowInst.name = '_opt_' + oi;
        fillH(rowInst);
        ow.appendChild(rowInst);

        var textNode = rowInst.findOne(function(n) { return n.name === '_optText' && n.type === 'TEXT'; });
        if (textNode) textNode.characters = options[oi];

        if (oi === selIdx && cbSet) {
          var cbInst = rowInst.findOne(function(n) { return n.name === 'checkbox' && n.type === 'INSTANCE'; });
          if (cbInst) cbInst.swapComponent(cbSet.filled);
        }
      }
    } else {
      for (var oi2 = 0; oi2 < options.length; oi2++) {
        mkOptRow(ow, options[oi2], oi2 === selIdx, oi2, font, PX, C, s, cbSet);
      }
    }

    // Footer (conditional)
    if (s.showClearButton) {
      var ftr = figma.createFrame();
      ftr.name = '_footer';
      ftr.resize(W, 36);
      ftr.layoutMode            = 'HORIZONTAL';
      ftr.primaryAxisSizingMode = 'FIXED';
      ftr.counterAxisSizingMode = 'AUTO';
      fillH(ftr);
      ftr.primaryAxisAlignItems = 'MAX';
      ftr.paddingLeft  = ftr.paddingRight = PX;
      ftr.paddingTop   = 8;
      ftr.paddingBottom = 10;
      ftr.fills = [solid(C.panel)];
      opContainer.appendChild(ftr);
      ftr.appendChild(mkText('× Clear', 11, C.red, font, 'Regular'));
    }

    openedMap[st] = op;
    allComps.push(op);
  }

  // ── Combine ──────────────────────────────────────────────────────────────────

  for (var ci = 0; ci < allComps.length; ci++) {
    figma.currentPage.appendChild(allComps[ci]);
  }

  var set = figma.combineAsVariants(allComps, figma.currentPage);
  set.name = label || 'Dropdown';
  set.fills = [solid(C.wrap)];

  set.layoutMode            = 'HORIZONTAL';
  set.primaryAxisSizingMode = 'AUTO';
  set.counterAxisSizingMode = 'AUTO';
  set.paddingLeft = set.paddingRight = set.paddingTop = set.paddingBottom = 40;
  set.itemSpacing = 24;
  try {
    set.layoutWrap         = 'WRAP';
    set.counterAxisSpacing = 24;
  } catch (_e) { /* layoutWrap not available in older API */ }
  set.counterAxisAlignItems = 'MIN';

  // ── Wire Prototype ─────────────────────────────────────────────────────────

  for (var wi = 0; wi < states.length; wi++) {
    var wst = states[wi];
    var wCl = closedMap[wst];
    var wOp = openedMap[wst];

    await wire(wCl, wOp.id);

    var wHdr = wOp.findOne(function(n) { return n.name === '_header'; });
    if (wHdr) await wire(wHdr, wCl.id);

    for (var ri = 0; ri < options.length; ri++) {
      var tgt = '_opt_' + ri;
      var wRow = wOp.findOne(function(n) { return n.name === tgt; });
      if (!wRow) continue;

      if (rowSet) {
        // Instance rows: combine hover swap + click navigation
        await setReactions(wRow, [
          {
            trigger: { type: 'ON_HOVER' },
            actions: [{
              type: 'NODE',
              destinationId: rowSet.hovered.id,
              navigation: 'CHANGE_TO',
              transition: null,
              preserveScrollPosition: false,
            }]
          },
          {
            trigger: { type: 'ON_CLICK' },
            actions: [{
              type: 'NODE',
              destinationId: closedMap[options[ri]].id,
              navigation: 'CHANGE_TO',
              transition: null,
              preserveScrollPosition: false,
            }]
          }
        ]);
      } else {
        await wire(wRow, closedMap[options[ri]].id);
      }
    }

    var wFtr = wOp.findOne(function(n) { return n.name === '_footer'; });
    if (wFtr) await wire(wFtr, closedMap['Default'].id);
  }

  return { set: set, cbSet: cbSet, rowSet: rowSet };
}

// ─── Component pieces ──────────────────────────────────────────────────────────

function mkTextBlock(labelStr, valueStr, font, C, s, valColor, useChip) {
  var block = figma.createFrame();
  block.name = '_textBlock';
  block.layoutMode            = 'VERTICAL';
  block.primaryAxisSizingMode = 'AUTO';
  block.counterAxisSizingMode = 'AUTO';
  block.itemSpacing = 2;
  block.fills = [];

  var lbl = mkText(labelStr, s.labelFontSize, C.label, font, s.labelFontWeight);
  fillH(lbl);
  lbl.textAutoResize = 'HEIGHT';
  block.appendChild(lbl);

  if (useChip) {
    block.appendChild(mkChip(valueStr, font, C, s));
  } else {
    var val = mkText(valueStr, s.optionsFontSize, valColor, font, s.optionsFontWeight);
    fillH(val);
    val.textAutoResize = 'HEIGHT';
    block.appendChild(val);
  }

  return block;
}

function mkValueWrap(child) {
  var wrap = figma.createFrame();
  wrap.name = '_valueWrap';
  wrap.layoutMode            = 'HORIZONTAL';
  wrap.primaryAxisSizingMode = 'AUTO';
  wrap.counterAxisSizingMode = 'AUTO';
  wrap.counterAxisAlignItems = 'CENTER';
  wrap.layoutGrow = 1;
  wrap.fills = [];
  wrap.itemSpacing = 6;
  wrap.appendChild(child);
  return wrap;
}

function mkChip(text, font, C, s) {
  var chip = figma.createFrame();
  chip.name = '_chip';
  chip.layoutMode            = 'HORIZONTAL';
  chip.primaryAxisSizingMode = 'AUTO';
  chip.counterAxisSizingMode = 'AUTO';
  chip.counterAxisAlignItems = 'CENTER';
  chip.paddingLeft  = 8;
  chip.paddingRight = 6;
  chip.paddingTop   = chip.paddingBottom = 3;
  chip.itemSpacing  = 4;
  chip.cornerRadius = 99;
  chip.fills = [{ type: 'SOLID', color: C.accent, opacity: 0.12 }];

  var sz = Math.max(10, s.optionsFontSize - 2);
  chip.appendChild(mkText(text, sz, C.value, font, s.optionsFontWeight));

  var xIcon = figma.createFrame();
  xIcon.name = '_close';
  xIcon.resize(sz, sz);
  xIcon.fills = [];
  var xv = figma.createVector();
  xv.vectorPaths = [{
    windingRule: 'NONE',
    data: 'M 2 2 L ' + (sz - 2) + ' ' + (sz - 2) + ' M ' + (sz - 2) + ' 2 L 2 ' + (sz - 2),
  }];
  xv.fills       = [];
  xv.strokes     = [solid(C.label)];
  xv.strokeWeight = 1.2;
  xv.strokeCap   = 'ROUND';
  xIcon.appendChild(xv);
  chip.appendChild(xIcon);

  return chip;
}

function mkOptRow(parent, optText, isSelected, idx, font, px, C, s, cbSet) {
  var row = figma.createFrame();
  row.name = '_opt_' + idx;
  row.resize(260, 40);
  row.layoutMode            = 'HORIZONTAL';
  row.primaryAxisSizingMode = 'FIXED';
  row.counterAxisSizingMode = 'AUTO';
  row.counterAxisAlignItems = 'CENTER';
  fillH(row);
  row.paddingLeft  = row.paddingRight = px;
  row.paddingTop   = row.paddingBottom = 10;
  row.itemSpacing  = 10;
  row.fills = [solid(C.bg)];

  if (s.showCheckbox) {
    if (cbSet) {
      var inst = (isSelected ? cbSet.filled : cbSet.empty).createInstance();
      inst.name = 'checkbox';
      row.appendChild(inst);
    } else {
      var cb = figma.createFrame();
      cb.name = 'checkbox';
      cb.resize(14, 14);
      cb.fills = [];
      cb.clipsContent = false;

      var bg = figma.createRectangle();
      bg.resize(14, 14);
      bg.cornerRadius = 3;
      if (isSelected) {
        bg.fills   = [solid(C.accent)];
        bg.strokes = [];
      } else {
        bg.fills       = [solid(C.white)];
        bg.strokes     = [solid(C.border)];
        bg.strokeWeight = 1;
      }
      cb.appendChild(bg);

      if (isSelected) {
        var ck = figma.createVector();
        ck.vectorPaths = [{
          windingRule: 'NONE',
          data: 'M 3 7 L 6 10 L 11 4',
        }];
        ck.fills       = [];
        ck.strokes     = [solid(C.white)];
        ck.strokeWeight = 1.5;
        ck.strokeCap   = 'ROUND';
        ck.strokeJoin  = 'ROUND';
        cb.appendChild(ck);
      }

      row.appendChild(cb);
    }
  }

  var t = mkText(optText, s.optionsFontSize, C.value, font, s.optionsFontWeight);
  t.layoutGrow     = 1;
  t.textAutoResize = 'HEIGHT';
  row.appendChild(t);

  parent.appendChild(row);
}

// ─── Primitives ────────────────────────────────────────────────────────────────

function solid(c) { return { type: 'SOLID', color: c }; }

function hexToRgb(hex) {
  hex = hex.replace('#', '');
  return {
    r: parseInt(hex.substring(0, 2), 16) / 255,
    g: parseInt(hex.substring(2, 4), 16) / 255,
    b: parseInt(hex.substring(4, 6), 16) / 255,
  };
}

function fillH(node) {
  node.layoutAlign = 'STRETCH';
  try { node.layoutSizingHorizontal = 'FILL'; } catch (_e) {}
}

function mkText(chars, size, color, font, style) {
  var t = figma.createText();
  t.fontName   = { family: font, style: style || 'Regular' };
  t.characters = chars;
  t.fontSize   = size;
  t.fills      = [solid(color)];
  return t;
}

function mkChevron(dir, color) {
  var f = figma.createFrame();
  f.name = 'chevron';
  f.resize(12, 8);
  f.fills = [];

  var v = figma.createVector();
  v.vectorPaths = [{
    windingRule: 'NONE',
    data: dir === 'down' ? 'M 1 1 L 6 6 L 11 1' : 'M 1 6 L 6 1 L 11 6',
  }];
  v.fills       = [];
  v.strokes     = [solid(color)];
  v.strokeWeight = 1.5;
  v.strokeCap   = 'ROUND';
  v.strokeJoin  = 'ROUND';

  f.appendChild(v);
  return f;
}

// ─── Prototype wiring ──────────────────────────────────────────────────────────

async function wire(node, destId) {
  await setReactions(node, [{
    trigger: { type: 'ON_CLICK' },
    actions: [{
      type:                   'NODE',
      destinationId:          destId,
      navigation:             'CHANGE_TO',
      transition:             null,
      preserveScrollPosition: false,
    }]
  }]);
}

async function setReactions(node, reactions) {
  if (typeof node.setReactionsAsync === 'function') {
    await node.setReactionsAsync(reactions);
  } else {
    node.reactions = reactions;
  }
}
