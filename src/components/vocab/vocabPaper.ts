/** 어휘 시험지 · 답안지 (Word / PDF) 만들기 */
import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType, AlignmentType, BorderStyle } from 'docx';
import fileSaver from 'file-saver';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import type { SATWord } from '../vocaWordSets';

const saveAs = fileSaver.saveAs || fileSaver;

export type PaperDirection = 'eng_to_kor' | 'kor_to_eng' | 'eng_only';
export type PaperMode = 'test' | 'answer' | 'both';

// ── DAY 라벨 헬퍼 — 어휘 PDF/Word 출력물에 선택된 DAY 표시용 ──────────────────
// [1,2,3,5] → "DAY 1-3, DAY 5"  /  [4] → "DAY 4"
export function formatDayLabel(days: number[]): string {
  const valid = (days || []).filter(d => Number.isFinite(d)).sort((a, b) => a - b);
  if (valid.length === 0) return '';
  const parts: string[] = [];
  let rangeStart = valid[0];
  let prev = valid[0];
  for (let i = 1; i <= valid.length; i++) {
    const cur = valid[i];
    if (cur !== prev + 1) {
      parts.push(rangeStart === prev ? `DAY ${rangeStart}` : `DAY ${rangeStart}-${prev}`);
      rangeStart = cur;
    }
    if (cur !== undefined) prev = cur;
  }
  return parts.join(', ');
}

// 파일명용 — [1,2,3,5] → "DAY1-3,5" (공백 없음)
export function formatDayFileTag(days: number[]): string {
  const valid = (days || []).filter(d => Number.isFinite(d)).sort((a, b) => a - b);
  if (valid.length === 0) return '';
  const parts: string[] = [];
  let rangeStart = valid[0];
  let prev = valid[0];
  for (let i = 1; i <= valid.length; i++) {
    const cur = valid[i];
    if (cur !== prev + 1) {
      parts.push(rangeStart === prev ? `${rangeStart}` : `${rangeStart}-${prev}`);
      rangeStart = cur;
    }
    if (cur !== undefined) prev = cur;
  }
  return `DAY${parts.join(',')}`;
}

/** 고른 단어로 시험지를 만드는 함수 두 개를 돌려준다. dayLabel 은 머리글, dayFileTag 는 파일 이름에 들어간다 */
export function createPaper(words: SATWord[], dayLabel: string, dayFileTag: string) {
  // Helper: build Word document sections for a given render mode
  const buildWordSections = (
    renderMode: 'test' | 'answer',
    dateStr: string,
    totalWords: number,
    direction: 'eng_to_kor' | 'kor_to_eng' | 'eng_only' = 'eng_to_kor'
  ) => {
    const ROWS_PER_COL = 30;
    const WORDS_PER_PAGE = ROWS_PER_COL * 2;
    const totalPages = Math.ceil(totalWords / WORDS_PER_PAGE);
    const WORD_TABLE_FONT_SIZE = 22;

    const numColW = 500;
    const engColW = 2100;
    const korColW = 2100;
    const totalTableW = 2 * (numColW + engColW + korColW);
    const cellBorders = {
      top: { style: BorderStyle.SINGLE, size: 1, color: 'DDDDDD' },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: 'DDDDDD' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    };
    const cellMargin = { top: 85, bottom: 85, left: 60, right: 60 };

    const isTest = renderMode === 'test';
    const instructionColor = isTest ? '0D9488' : 'EA580C';
    const sections: any[] = [];

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const pageStart = pageIdx * WORDS_PER_PAGE;
      const pageWords = words.slice(pageStart, pageStart + WORDS_PER_PAGE);
      const leftWords = pageWords.slice(0, ROWS_PER_COL);
      const rightWords = pageWords.slice(ROWS_PER_COL);
      const maxRows = ROWS_PER_COL;

      const rangeStart = pageStart + 1;
      const rangeEnd = Math.min(pageStart + WORDS_PER_PAGE, totalWords);
      const pageLabel = totalPages > 1 ? ` [${pageIdx + 1}/${totalPages} 페이지]` : '';

      const headerParagraphs: Paragraph[] = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 80 },
          children: [new TextRun({ text: dateStr, size: 18, color: '666666' })]
        }),
        // 선택된 DAY 라벨 — 출력물 헤더에 표시 (예: "DAY 1-3, DAY 5")
        ...(dayLabel ? [new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 60 },
          children: [new TextRun({ text: dayLabel, size: 22, color: instructionColor, bold: true })]
        })] : []),
      ];

      const nameScoreTable = new Table({
        width: { size: 3000, type: WidthType.DXA },
        rows: [
          new TableRow({ children: [
            new TableCell({ width: { size: 3000, type: WidthType.DXA }, margins: { top: 30, bottom: 30, left: 60, right: 60 },
              children: [new Paragraph({ children: [new TextRun({ text: '이름', size: 18 })] })],
              borders: { top: { style: BorderStyle.SINGLE, size: 1, color: '999999' }, bottom: { style: BorderStyle.SINGLE, size: 1, color: '999999' }, left: { style: BorderStyle.SINGLE, size: 1, color: '999999' }, right: { style: BorderStyle.SINGLE, size: 1, color: '999999' } }
            })
          ] }),
          new TableRow({ children: [
            new TableCell({ width: { size: 3000, type: WidthType.DXA }, margins: { top: 30, bottom: 30, left: 60, right: 60 },
              children: [new Paragraph({ children: [ new TextRun({ text: '맞은 개수       ', size: 18 }), new TextRun({ text: `/ ${totalWords}`, size: 18 }) ] })],
              borders: { top: { style: BorderStyle.SINGLE, size: 1, color: '999999' }, bottom: { style: BorderStyle.SINGLE, size: 1, color: '999999' }, left: { style: BorderStyle.SINGLE, size: 1, color: '999999' }, right: { style: BorderStyle.SINGLE, size: 1, color: '999999' } }
            })
          ] })
        ]
      });

      const directionInstructions: Record<string, string> = {
        eng_to_kor: '왼쪽 영어 단어에 어울리는 한글 뜻을 작성해보세요.',
        kor_to_eng: '왼쪽 한글 뜻에 해당하는 영어 단어를 작성해보세요.',
        eng_only: '왼쪽 영어 단어의 영어 정의(Definition)를 작성해보세요.',
      };
      const instructionText = isTest
        ? `(${rangeStart}~${rangeEnd}) ※ ${directionInstructions[direction]}${pageLabel}`
        : `(${rangeStart}~${rangeEnd}) ※ 답안지 — 정답 확인용${pageLabel}`;

      const instructionParagraph = new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 120 },
        children: [new TextRun({ text: instructionText, size: 16, color: instructionColor, bold: true })]
      });

      const tableRows: TableRow[] = [];
      for (let i = 0; i < maxRows; i++) {
        const leftWord = leftWords[i] || null;
        const rightWord = rightWords[i] || null;
        const leftNum = leftWord ? String(pageStart + i + 1) : '';
        const rightNum = rightWord ? String(pageStart + ROWS_PER_COL + i + 1) : '';

        // Determine column content based on direction
        const getCol1 = (w: SATWord | null) => {
          if (!w) return '';
          if (direction === 'kor_to_eng') return w.korean;
          return w.english; // eng_to_kor, eng_only
        };
        const getCol2Test = (w: SATWord | null) => '';
        const getCol2Answer = (w: SATWord | null) => {
          if (!w) return '';
          if (direction === 'eng_to_kor') return w.korean;
          if (direction === 'kor_to_eng') return w.english;
          return w.definition || w.korean; // eng_only
        };

        const cells: TableCell[] = [
          new TableCell({ width: { size: numColW, type: WidthType.DXA }, margins: cellMargin, verticalAlign: 'center' as any, children: [new Paragraph({ children: [new TextRun({ text: leftNum, size: WORD_TABLE_FONT_SIZE, color: '888888', bold: true })] })], borders: cellBorders }),
          new TableCell({ width: { size: engColW, type: WidthType.DXA }, margins: cellMargin, verticalAlign: 'center' as any, children: [new Paragraph({ children: [new TextRun({ text: getCol1(leftWord), size: WORD_TABLE_FONT_SIZE, bold: true })] })], borders: cellBorders }),
          new TableCell({ width: { size: korColW, type: WidthType.DXA }, margins: cellMargin, verticalAlign: 'center' as any, children: [new Paragraph({ children: isTest ? [new TextRun({ text: getCol2Test(leftWord), size: WORD_TABLE_FONT_SIZE, bold: true })] : [new TextRun({ text: getCol2Answer(leftWord), size: WORD_TABLE_FONT_SIZE, color: 'EA580C', bold: true })] })], borders: cellBorders }),
          new TableCell({ width: { size: numColW, type: WidthType.DXA }, margins: cellMargin, verticalAlign: 'center' as any, children: [new Paragraph({ children: [new TextRun({ text: rightNum, size: WORD_TABLE_FONT_SIZE, color: '888888', bold: true })] })], borders: cellBorders }),
          new TableCell({ width: { size: engColW, type: WidthType.DXA }, margins: cellMargin, verticalAlign: 'center' as any, children: [new Paragraph({ children: [new TextRun({ text: getCol1(rightWord), size: WORD_TABLE_FONT_SIZE, bold: true })] })], borders: cellBorders }),
          new TableCell({ width: { size: korColW, type: WidthType.DXA }, margins: cellMargin, verticalAlign: 'center' as any, children: [new Paragraph({ children: isTest ? [new TextRun({ text: getCol2Test(rightWord), size: WORD_TABLE_FONT_SIZE, bold: true })] : [new TextRun({ text: getCol2Answer(rightWord), size: WORD_TABLE_FONT_SIZE, color: 'EA580C', bold: true })] })], borders: cellBorders }),
        ];
        tableRows.push(new TableRow({ children: cells }));
      }

      const vocabTable = new Table({ width: { size: totalTableW, type: WidthType.DXA }, rows: tableRows });

      const sectionChildren: any[] = [];
      if (isTest && pageIdx === 0) {
        sectionChildren.push(...headerParagraphs, nameScoreTable, instructionParagraph, vocabTable);
      } else {
        sectionChildren.push(...headerParagraphs, instructionParagraph, vocabTable);
      }

      sections.push({
        properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
        children: sectionChildren
      });
    }

    return sections;
  };

  // Generate Word document (paginated: 60 words per page, 'both' = test sections + answer sections)
  const generateWordDocument = async (mode: 'test' | 'answer' | 'both', direction: 'eng_to_kor' | 'kor_to_eng' | 'eng_only' = 'eng_to_kor') => {
    const today = new Date();
    const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
    const totalWords = words.length;

    let sections: any[];
    if (mode === 'both') {
      const testSections = buildWordSections('test', dateStr, totalWords, direction);
      const answerSections = buildWordSections('answer', dateStr, totalWords, direction);
      sections = [...testSections, ...answerSections];
    } else {
      sections = buildWordSections(mode, dateStr, totalWords, direction);
    }

    const dirLabel = direction === 'eng_to_kor' ? '영한' : direction === 'kor_to_eng' ? '한영' : '영영';
    const doc = new Document({ sections });
    const blob = await Packer.toBlob(doc);
    const fileName = mode === 'test' ? '시험지' : mode === 'answer' ? '답안지' : '시험지_답안지';
      saveAs(blob, `TOEFL_어휘_${dirLabel}_${fileName}${dayFileTag ? `_${dayFileTag}` : ''}_${dateStr}.docx`);
  };

  // Helper: render one set of paginated PDF pages for a given render mode
  const renderPdfPages = async (
    pdfDoc: any,
    renderMode: 'test' | 'answer',
    dateStr: string,
    totalWords: number,
    isFirstSection: boolean,
    direction: 'eng_to_kor' | 'kor_to_eng' | 'eng_only' = 'eng_to_kor'
  ) => {
    const PDF_ROWS_PER_COL = 30;
    const WORDS_PER_PAGE = PDF_ROWS_PER_COL * 2;
    const totalPages = Math.ceil(totalWords / WORDS_PER_PAGE);

    const cfgMap = {
      test: {
        headerColor: '#0D9488', headerBg: '#F0FDFA',
        badgeText: 'TEST', badgeBg: '#0D9488',
        showNameBox: true, showScoreBox: true,
        answerBg: '#FAFAFA', korColor: '#000', borderColor: '#ddd',
      },
      answer: {
        headerColor: '#EA580C', headerBg: '#FFF7ED',
        badgeText: 'ANSWER KEY', badgeBg: '#EA580C',
        showNameBox: false, showScoreBox: false,
        answerBg: '#FFF7ED', korColor: '#EA580C', borderColor: '#FDBA74',
      },
    };
    const cfg = cfgMap[renderMode];

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      if (!(isFirstSection && pageIdx === 0)) pdfDoc.addPage();

      const pageStart = pageIdx * WORDS_PER_PAGE;
      const pageWords = words.slice(pageStart, pageStart + WORDS_PER_PAGE);
      const leftWords = pageWords.slice(0, PDF_ROWS_PER_COL);
      const rightWords = pageWords.slice(PDF_ROWS_PER_COL);
      const maxRows = PDF_ROWS_PER_COL;

      const rangeStart = pageStart + 1;
      const rangeEnd = Math.min(pageStart + WORDS_PER_PAGE, totalWords);
      const pageLabel = totalPages > 1 ? ` [${pageIdx + 1}/${totalPages}]` : '';
      const pdfDirInstructions: Record<string, string> = {
        eng_to_kor: '왼쪽 영어 단어에 어울리는 한글 뜻을 작성해보세요.',
        kor_to_eng: '왼쪽 한글 뜻에 해당하는 영어 단어를 작성해보세요.',
        eng_only: '왼쪽 영어 단어의 영어 정의(Definition)를 작성해보세요.',
      };
      const instructionText = renderMode === 'answer'
        ? `(${rangeStart}~${rangeEnd}) ※ 답안지 — 정답 확인용${pageLabel}`
        : `(${rangeStart}~${rangeEnd}) ※ ${pdfDirInstructions[direction]}${pageLabel}`;

      // Direction-aware column helpers
      const pdfCol1 = (w: SATWord | null) => {
        if (!w) return '';
        if (direction === 'kor_to_eng') return w.korean;
        return w.english;
      };
      const pdfCol2 = (w: SATWord | null, isTest: boolean) => {
        if (!w) return '';
        if (isTest) return '';
        if (direction === 'eng_to_kor') return w.korean;
        if (direction === 'kor_to_eng') return w.english;
        return w.definition || w.korean;
      };
      const isTestMode = renderMode === 'test';

      let tableRows = '';
      for (let i = 0; i < maxRows; i++) {
        const lw = leftWords[i] || null;
        const rw = rightWords[i] || null;
        const leftNum = lw ? pageStart + i + 1 : '';
        const rightNum = rw ? pageStart + PDF_ROWS_PER_COL + i + 1 : '';
        const leftCol1 = pdfCol1(lw);
        const leftCol2 = pdfCol2(lw, isTestMode);
        const rightCol1 = pdfCol1(rw);
        const rightCol2 = pdfCol2(rw, isTestMode);
        const korBg = isTestMode ? '#FAFAFA' : cfg.answerBg;
        const rowBorder = `border-bottom:1px solid ${cfg.borderColor}`;

        tableRows += `<tr>
          <td style="width:5%;text-align:center;padding:9px 4px;${rowBorder};font-size:13px;color:#888">${leftNum}</td>
          <td style="width:22%;padding:9px 10px;${rowBorder};font-size:13px;font-weight:bold">${leftCol1}</td>
          <td style="width:23%;padding:9px 10px;${rowBorder};font-size:13px;color:${cfg.korColor};background:${korBg}">${leftCol2}</td>
          <td style="width:5%;text-align:center;padding:9px 4px;${rowBorder};font-size:13px;color:#888">${rightNum}</td>
          <td style="width:22%;padding:9px 10px;${rowBorder};font-size:13px;font-weight:bold">${rightCol1}</td>
          <td style="width:23%;padding:9px 10px;${rowBorder};font-size:13px;color:${cfg.korColor};background:${korBg}">${rightCol2}</td>
        </tr>`;
      }

      const nameScoreHtml = (cfg.showNameBox && pageIdx === 0) ? `
        <table style="border:1px solid #999;border-collapse:collapse;margin-bottom:10px">
          <tr><td style="border:1px solid #999;padding:5px 12px;font-size:12px;width:200px">이름</td></tr>
          ${cfg.showScoreBox ? `<tr><td style="border:1px solid #999;padding:5px 12px;font-size:12px">맞은 개수&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;/ ${totalWords}</td></tr>` : ''}
        </table>
      ` : '';

      const htmlContent = `
        <div style="width:760px;padding:20px 17px;font-family:'Malgun Gothic','맑은 고딕','Apple SD Gothic Neo','Noto Sans KR',sans-serif;background:#fff">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
            <div style="text-align:left;color:#666;font-size:11px">${dateStr}</div>
            <div style="display:flex;align-items:center;gap:6px">
              ${dayLabel ? `<div style="display:inline-block;padding:3px 10px;border-radius:4px;border:1px solid ${cfg.headerColor};color:${cfg.headerColor};font-size:10px;font-weight:bold">${dayLabel}</div>` : ''}
              <div style="display:inline-block;padding:3px 12px;border-radius:4px;background:${cfg.badgeBg};color:#fff;font-size:10px;font-weight:bold;letter-spacing:1px">${cfg.badgeText}</div>
            </div>
          </div>
          ${nameScoreHtml}
          <div style="text-align:center;padding:6px 0;margin-bottom:8px;background:${cfg.headerBg};border-radius:4px;border-left:4px solid ${cfg.headerColor}">
            <span style="color:${cfg.headerColor};font-size:12px;font-weight:bold">
              ${instructionText}
            </span>
          </div>
          <table style="width:100%;border-collapse:collapse;border-top:2px solid ${cfg.headerColor}">
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      `;

      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:800px;height:1200px;border:none;visibility:hidden;';
      document.body.appendChild(iframe);
      const iframeDoc = iframe.contentDocument || iframe.contentWindow!.document;
      iframeDoc.open();
      iframeDoc.write(`<!DOCTYPE html><html><head><style>*{margin:0;padding:0;box-sizing:border-box;}</style></head><body>${htmlContent}</body></html>`);
      iframeDoc.close();

      try {
        const targetEl = iframeDoc.body.firstElementChild as HTMLElement;
        const canvas = await html2canvas(targetEl, {
          scale: 2, useCORS: true, backgroundColor: '#ffffff',
          windowWidth: 800, windowHeight: targetEl.scrollHeight + 100,
        });
        const imgData = canvas.toDataURL('image/png');
        const marginX = 5, marginY = 5;
        const maxW = 210 - marginX * 2, maxH = 297 - marginY * 2;
        const aspectRatio = canvas.width / canvas.height;
        let imgWidth = maxW, imgHeight = imgWidth / aspectRatio;
        if (imgHeight > maxH) { imgHeight = maxH; imgWidth = imgHeight * aspectRatio; }
        const offsetX = (210 - imgWidth) / 2;
        pdfDoc.addImage(imgData, 'PNG', offsetX, marginY, imgWidth, imgHeight);
      } finally {
        document.body.removeChild(iframe);
      }
    }
  };

  // Generate PDF document (paginated: 60 words per page, 'both' = test pages + answer pages)
  const generatePdfDocument = async (mode: 'test' | 'answer' | 'both', direction: 'eng_to_kor' | 'kor_to_eng' | 'eng_only' = 'eng_to_kor') => {
    const today = new Date();
    const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
    const totalWords = words.length;
    const pdfDoc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    if (mode === 'both') {
      await renderPdfPages(pdfDoc, 'test', dateStr, totalWords, true, direction);
      await renderPdfPages(pdfDoc, 'answer', dateStr, totalWords, false, direction);
    } else {
      await renderPdfPages(pdfDoc, mode, dateStr, totalWords, true, direction);
    }

    const dirLabel = direction === 'eng_to_kor' ? '영한' : direction === 'kor_to_eng' ? '한영' : '영영';
    const fileName = mode === 'test' ? '시험지' : mode === 'answer' ? '답안지' : '시험지_답안지';
      pdfDoc.save(`TOEFL_어휘_${dirLabel}_${fileName}${dayFileTag ? `_${dayFileTag}` : ''}_${dateStr}.pdf`);
  };

  return { generateWordDocument, generatePdfDocument };
}
