const PDFDocument = require('pdfkit');
module.exports = (r, res) => {
  const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: 'Sprint retrospective' } });
  res.attachment('Retrospective-' + r.id + '.pdf');
  doc.pipe(res);
  function heading(text) {
    if (doc.y > 700) doc.addPage();
    doc
      .moveDown(0.6)
      .font('Helvetica-Bold')
      .fontSize(15)
      .fillColor('#1D4ED8')
      .text(text)
      .moveDown(0.4);
  }
  function line(text) {
    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor('#13284a')
      .text(text, { lineGap: 3 })
      .moveDown(0.3);
  }
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor('#1D4ED8')
    .text('THE AGILE MASTER     /     SPRINT RETROSPECTIVE');
  doc
    .moveDown()
    .fontSize(24)
    .fillColor('#0f1f38')
    .text(r.project + ' / ' + r.sprint);
  line('Meeting closed on ' + r.endedAt.toUTCString());
  heading('Sprint performance');
  Object.entries(r.summary).forEach(([key, v]) => line(key + '   /   ' + v));
  heading('Attendance');
  r.people.forEach((p) =>
    line(p.name + '  /  ' + p.role + '  /  ' + (r.attendees.includes(p.id) ? 'Present' : 'Absent')),
  );
  heading('Anonymous feedback and voting');
  if (!r.notes.length) line('No feedback recorded.');
  r.notes.forEach((n) => line(n.category + '  /  ' + n.votes + (n.votes === 1 ? ' vote     ' : ' votes     ') + n.text));
  heading('Agreed improvements');
  if (!r.actions.length) line('No action items recorded.');
  r.actions.forEach((a) => {
    line(a.title + '  /  ' + a.priority + ' priority  /  ' + a.status);
    line(a.description);
    line(
      'Owner: ' +
        r.people.find((p) => p.id === a.assignedTo)?.name +
        '     Target: ' +
        (a.target?.name || 'Next sprint'),
    );
  });
  doc.end();
};
