# Roadmap

What is planned for the app, in order. Each task has its own issue, and its spec is accepted before work starts.

---

## 🔜 [0.8.0] Base

1. Remove the libraries the app no longer uses (#82)
2. Replace `react-native-modal` with React Native's `Modal` (#83)
3. Test the real APK before publishing a version (#36)
4. Update Expo and React Native, one version at a time (#75)

The APK test comes before the update because the new Expo versions change how the APK is built, and the Android flows only use Expo Go.

---

## [0.9.0] Data

- Whole cents and local storage with SQLite, `expo-sqlite` (#52)
- Internal values in English, such as `INGRESOS` and `GASTOS` (with #52)
- Category colors saved by name (#84)
- Back up and restore all the data (#85)

The data saved by earlier versions is not kept: so far there is only test data.

---

## To decide after 0.9.0

- Redesign of the interface, one screen at a time
- Spanish and English, chosen in Ajustes. After the redesign, if there is one, so that no screen is translated twice
- TypeScript little by little, starting with the domain (#76)

---

## [1.0.0]

- README with screenshots, architecture and instructions
- Final icon, splash screen and graphics
- Privacy policy
- Google Play: internal testing, closed testing and production

---

## 💡 Ideas without a date

- CSV export and import
- Expandable panel on the main screen with the detail of each category
- Better category charts
- Slider to change the date
- Budgets by category
- Recurring transactions
- Reminders with local notifications

---

## 📌 Notes

- The list can change as features are tried, and the versions are tentative.
- Excel import and export is ruled out because of a vulnerability in `xlsx`.
- New personal Google Play accounts need at least 12 testers for 14 days in closed testing before production.
