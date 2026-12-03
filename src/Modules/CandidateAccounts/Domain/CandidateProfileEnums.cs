namespace Ats.Modules.CandidateAccounts.Domain;

// Optional for everyone. Gender isn't asked, so a candidate the question doesn't apply to leaves it empty.
public enum MilitaryStatus { Completed, Exempt, Postponed, NotCompleted }

// Turkish licence classes, declared in the official order so a sorted list reads the way the licence does.
public enum DrivingLicenseClass { M, A1, A2, A, B1, B, BE, C1, C1E, C, CE, D1, D1E, D, DE, F, G }

// Lise, Önlisans, Lisans, Yüksek lisans, Doktora.
public enum EducationLevel { HighSchool, Associate, Bachelor, Master, Doctorate }
