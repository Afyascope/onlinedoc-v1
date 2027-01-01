import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { PatientMedicalHistoryRecord } from "@/lib/patient-medical-history";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const BRAND = rgb(0.173, 0.694, 0.737);
const BRAND_DARK = rgb(0.078, 0.569, 0.607);
const TEXT = rgb(0.12, 0.15, 0.2);
const MUTED = rgb(0.4, 0.43, 0.48);
const LINE = rgb(0.85, 0.87, 0.89);
const ALLERGY_BG = rgb(1, 0.94, 0.94);
const ALLERGY_TEXT = rgb(0.58, 0.12, 0.12);

function safeText(value: string) {
  return value
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");
}

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "Not provided";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "Not provided" : date.toISOString().slice(0, 10);
}

function recordedDate(value: string | null, year: number | null) {
  return value || (year ? `Approximately ${year}` : "Not provided");
}

function reviewText(review: string) {
  if (review === "none") return "Patient reports none.";
  if (review === "unknown") return "Patient is unsure. No negative finding is inferred.";
  if (review === "reported") return "";
  return "Not answered. This must not be interpreted as a negative finding.";
}

class MedicalHistoryPdfLayout {
  readonly document: PDFDocument;
  readonly regular: PDFFont;
  readonly bold: PDFFont;
  page!: PDFPage;
  y = 0;
  pageNumber = 0;

  private constructor(document: PDFDocument, regular: PDFFont, bold: PDFFont) {
    this.document = document;
    this.regular = regular;
    this.bold = bold;
  }

  static async create() {
    const document = await PDFDocument.create();
    const regular = await document.embedFont(StandardFonts.Helvetica);
    const bold = await document.embedFont(StandardFonts.HelveticaBold);
    const layout = new MedicalHistoryPdfLayout(document, regular, bold);
    layout.addPage();
    return layout;
  }

  addPage() {
    this.page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.pageNumber += 1;
    this.page.drawRectangle({ x: 0, y: PAGE_HEIGHT - 7, width: PAGE_WIDTH, height: 7, color: BRAND });
    this.page.drawText("OnlineDoc", { x: MARGIN, y: PAGE_HEIGHT - 36, size: 19, font: this.bold, color: BRAND_DARK });
    this.page.drawText("Confidential patient-reported health information", {
      x: MARGIN,
      y: PAGE_HEIGHT - 52,
      size: 8,
      font: this.regular,
      color: MUTED,
    });
    this.y = PAGE_HEIGHT - 76;
  }

  ensureSpace(height: number) {
    if (this.y - height < MARGIN + 30) this.addPage();
  }

  wrap(value: string, font: PDFFont, size: number, maxWidth = CONTENT_WIDTH) {
    const text = safeText(value);
    if (!text) return [""];
    const lines: string[] = [];
    let current = "";
    for (const word of text.split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else if (current) {
        lines.push(current);
        current = word;
      } else {
        let chunk = "";
        for (const character of word) {
          if (font.widthOfTextAtSize(chunk + character, size) > maxWidth && chunk) {
            lines.push(chunk);
            chunk = character;
          } else {
            chunk += character;
          }
        }
        current = chunk;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  paragraph(value: string, options: { bold?: boolean; color?: ReturnType<typeof rgb>; size?: number; indent?: number } = {}) {
    const size = options.size ?? 9.5;
    const font = options.bold ? this.bold : this.regular;
    const indent = options.indent ?? 0;
    const lineHeight = size * 1.4;
    for (const line of this.wrap(value, font, size, CONTENT_WIDTH - indent)) {
      this.ensureSpace(lineHeight);
      this.page.drawText(line, {
        x: MARGIN + indent,
        y: this.y - size,
        size,
        font,
        color: options.color ?? TEXT,
      });
      this.y -= lineHeight;
    }
  }

  title(value: string) {
    this.ensureSpace(38);
    this.page.drawText(safeText(value), { x: MARGIN, y: this.y - 22, size: 17, font: this.bold, color: TEXT });
    this.y -= 38;
  }

  section(value: string) {
    this.ensureSpace(34);
    this.y -= 5;
    this.page.drawText(safeText(value.toUpperCase()), { x: MARGIN, y: this.y - 10, size: 9, font: this.bold, color: BRAND_DARK });
    this.y -= 18;
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: PAGE_WIDTH - MARGIN, y: this.y }, thickness: 0.7, color: LINE });
    this.y -= 10;
  }

  field(label: string, value: string) {
    this.paragraph(`${label}: ${value || "Not provided"}`);
  }

  allergyBox(items: string[]) {
    const lines = items.flatMap((item) => this.wrap(item, this.regular, 9.5, CONTENT_WIDTH - 24));
    const lineHeight = 14;
    let remaining = [...lines];
    while (remaining.length > 0) {
      const availableLines = Math.max(1, Math.floor((this.y - MARGIN - 30 - 20) / lineHeight));
      const chunk = remaining.slice(0, availableLines);
      const height = chunk.length * lineHeight + 18;
      this.ensureSpace(height);
      const top = this.y;
      this.page.drawRectangle({ x: MARGIN, y: top - height, width: CONTENT_WIDTH, height, color: ALLERGY_BG });
      this.page.drawRectangle({ x: MARGIN, y: top - height, width: 3, height, color: rgb(0.75, 0.2, 0.2) });
      let lineY = top - 14;
      for (const line of chunk) {
        this.page.drawText(line, { x: MARGIN + 12, y: lineY, size: 9.5, font: this.regular, color: ALLERGY_TEXT });
        lineY -= lineHeight;
      }
      this.y = top - height - 8;
      remaining = remaining.slice(chunk.length);
    }
  }

  finish() {
    const pages = this.document.getPages();
    pages.forEach((page, index) => {
      page.drawLine({
        start: { x: MARGIN, y: MARGIN },
        end: { x: PAGE_WIDTH - MARGIN, y: MARGIN },
        thickness: 0.6,
        color: LINE,
      });
      page.drawText(`OnlineDoc · Patient Medical History · Page ${index + 1} of ${pages.length}`, {
        x: MARGIN,
        y: MARGIN - 15,
        size: 7,
        font: this.regular,
        color: MUTED,
      });
    });
    return this.document.save();
  }
}

export async function generatePatientMedicalHistoryPdf(input: {
  patientId: string;
  patientName: string;
  patientEmail: string;
  record: PatientMedicalHistoryRecord;
  generatedAt?: Date;
}) {
  const { record } = input;
  const pdf = await MedicalHistoryPdfLayout.create();
  pdf.title("Patient Medical History");
  pdf.field("Patient", input.patientName);
  pdf.field("Patient ID", input.patientId);
  pdf.field("Email", input.patientEmail);
  pdf.field("PDF generated", formatDate(input.generatedAt ?? new Date()));
  pdf.field("Record last updated", formatDate(record.lastUpdatedAt));
  pdf.field("Record status", record.status);
  pdf.paragraph("This record contains patient-reported information and has not necessarily been independently verified.", {
    color: MUTED,
    size: 8.5,
  });

  pdf.section("Allergies — review before care");
  const allergies = record.allergies.map((item) =>
    `${item.category}: ${item.allergen} — reaction: ${item.reaction}${item.severity ? `; severity: ${item.severity}` : ""}`,
  );
  pdf.allergyBox(allergies.length ? allergies : [reviewText(record.allergiesReview)]);

  pdf.section("Medical conditions");
  if (record.conditions.length) {
    for (const item of record.conditions) {
      pdf.paragraph(item.conditionName, { bold: true });
      pdf.field("Status", item.status);
      pdf.field("Diagnosed", recordedDate(item.diagnosedOn, item.diagnosedYear));
      if (item.details) pdf.field("Details", item.details);
    }
  } else {
    pdf.paragraph(reviewText(record.conditionsReview));
  }

  pdf.section("Medications");
  const currentMedications = record.medications.filter((item) => item.currentlyTaking !== false);
  pdf.paragraph("Current medications", { bold: true });
  if (currentMedications.length) {
    for (const item of currentMedications) {
      pdf.paragraph(item.medicationName, { bold: true });
      pdf.field("Strength", item.strength || "Not provided");
      pdf.field("Dose", item.dose || "Not provided");
      pdf.field("Route", item.route || "Not provided");
      pdf.field("Frequency", item.frequency || "Not provided");
      pdf.field("Reason", item.reason || "Not provided");
      pdf.field("Started", item.startDate || "Not provided");
      if (item.currentlyTaking === null) pdf.field("Taking status", "Not confirmed");
      if (item.obtainedOutsideOnlineDoc) pdf.field("Prescription source", "Outside OnlineDoc");
    }
  } else {
    pdf.paragraph(reviewText(record.medicationsReview));
  }
  const previousMedications = record.medications.filter((item) => item.currentlyTaking === false);
  if (previousMedications.length) {
    pdf.paragraph("Previous medications", { bold: true });
    for (const item of previousMedications) {
      pdf.paragraph(`${item.medicationName}${item.strength ? ` · ${item.strength}` : ""}`);
    }
  }

  pdf.section("Surgical history");
  if (record.surgeries.length) {
    for (const item of record.surgeries) {
      pdf.paragraph(item.procedure, { bold: true });
      pdf.field("Date", recordedDate(item.procedureDate, item.approximateYear));
      pdf.field("Facility", item.facility || "Not provided");
      if (item.details) pdf.field("Details", item.details);
    }
  } else {
    pdf.paragraph(record.reviewedSections.includes("surgeries")
      ? "Reviewed; no entry provided. This does not establish that no procedure occurred."
      : "Not reviewed or answered. This does not establish that no procedure occurred.");
  }

  pdf.section("Hospitalisation history");
  if (record.hospitalisations.length) {
    for (const item of record.hospitalisations) {
      pdf.paragraph(item.reason, { bold: true });
      pdf.field("Facility", item.facility || "Not provided");
      pdf.field("Admission date", recordedDate(item.admissionDate, item.approximateYear));
      if (item.details) pdf.field("Details", item.details);
    }
  } else {
    pdf.paragraph(record.reviewedSections.includes("hospitalisations")
      ? "Reviewed; no entry provided. This does not establish that no hospitalisation occurred."
      : "Not reviewed or answered. This does not establish that no hospitalisation occurred.");
  }

  pdf.section("Family history");
  if (record.familyHistory.length) {
    for (const item of record.familyHistory) {
      pdf.paragraph(`${item.condition} · ${item.relationship}`, { bold: true });
      if (item.details) pdf.field("Details", item.details);
    }
  } else {
    pdf.paragraph(record.reviewedSections.includes("familyHistory")
      ? "Reviewed; no entry provided. This does not establish that no relevant family history exists."
      : "Not reviewed or answered. This does not establish that no relevant family history exists.");
  }

  pdf.section("Lifestyle");
  pdf.field("Smoking status", record.lifestyle.smokingStatus || "Not provided");
  pdf.field("Alcohol use", record.lifestyle.alcoholUse || "Not provided");
  pdf.field("Physical activity", record.lifestyle.physicalActivity || "Not provided");
  pdf.field("Other lifestyle information", record.lifestyle.other || "Not provided");
  if (!record.reviewedSections.includes("lifestyle")) {
    pdf.paragraph("This section has not been marked reviewed; blank fields are not negative findings.", { color: MUTED, size: 8.5 });
  }

  pdf.section("Reproductive health");
  if (record.reproductiveHealth.relevant === false) {
    pdf.paragraph("Patient indicated this section is not relevant to them.");
  } else if (record.reproductiveHealth.relevant === true) {
    pdf.field("Pregnancy status", record.reproductiveHealth.pregnancyStatus || "Not provided");
    pdf.field("Gravidity", record.reproductiveHealth.gravidity?.toString() ?? "Not provided");
    pdf.field("Parity", record.reproductiveHealth.parity?.toString() ?? "Not provided");
    pdf.field("Menstrual history", record.reproductiveHealth.menstrualHistory || "Not provided");
    pdf.field("Additional information", record.reproductiveHealth.details || "Not provided");
  } else {
    pdf.paragraph("Not answered. This does not establish that this section is not relevant.");
  }

  pdf.section("Other chronic health concerns and additional information");
  pdf.field("Other chronic health concerns", record.otherChronicConcerns || "Not provided");
  pdf.field("Additional information", record.additionalInformation || "Not provided");
  if (!record.reviewedSections.includes("additionalInformation")) {
    pdf.paragraph("This section has not been marked reviewed; blank fields are not negative findings.", { color: MUTED, size: 8.5 });
  }

  pdf.section("Supporting medical documents");
  if (record.documents.length) {
    for (const document of record.documents) {
      pdf.paragraph(`${document.fileName} · ${document.fileType} · ${Math.ceil(document.fileSize / 1024)} KB`);
    }
    pdf.paragraph("Documents remain privately stored in OnlineDoc and are not embedded in this PDF.", { color: MUTED, size: 8.5 });
  } else {
    pdf.paragraph("No supporting documents attached. This is not a negative medical finding.");
  }

  return pdf.finish();
}
