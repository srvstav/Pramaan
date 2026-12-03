# Pramaan

Pramaan grades housing townships every quarter on five indicators: water drawn, water reused, common-area grid energy after solar, wet waste composted and green cover. Each figure comes from documents the township already pays for and is checked against a second source.

This repository holds one web codebase that ships as two products:

- **The public website** (`/`): explains Pramaan, estimates savings for a township, and lets anyone look up a township's label.
- **The committee app** (`/app`): used by a housing society's accounts person to upload monthly bills, see the grade, read each indicator's two sources and track faults. It is packaged as an Android APK with Capacitor.

## How the grade is calculated

The rules live in `src/lib/model.ts`:

- Water, energy and waste figures come from bills and are matched to payments in the society bank statement.
- Water reused counts only in months whose pollution board lab test passed.
- Green cover comes from two Sentinel-2 satellite images in the same quarter.
- When two sources differ by more than 8%, the worse figure is used and the site is flagged for inspection.
- A missing document scores E, and the township's grade is the lowest of its five indicator grades.

## Bill reading

`src/lib/reader.ts` reads figures from uploaded files on the device. PDFs are read with Mozilla's pdf.js, and photos are read with Tesseract.js OCR. The figures only pre-fill the form, and the person checks them before saving.

## Sample data

The three townships in `src/lib/sample.ts` are invented for demonstration. Data entered in the app is stored on the device.

## Run and build

```bash
npm install
npm run dev          # local development
npm run build        # web build in dist/
npx cap add android && npx cap sync android && (cd android && ./gradlew assembleDebug)
```

Every push to `main` builds a debug APK in GitHub Actions (`.github/workflows/android.yml`). Download it from the run's artifacts.
