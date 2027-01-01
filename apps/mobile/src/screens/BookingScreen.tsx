import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  Platform,
  KeyboardAvoidingView,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import DateTimePicker from '@react-native-community/datetimepicker';
import { colors, theme } from '../theme/colors';
import Button from '../components/Button';
import { supabase } from '../utils/supabase';
import { createOrderViaServer } from '../utils/mobileApi';
import { bookingConsentMissing, bookingConsentPayload } from '../utils/bookingConsent';
import { OFFICIAL_PAYMENT_ACCOUNT } from '../config/official';

interface BookingScreenProps {
  userId: string;
  onSubmit: () => void;
}

type BookingStep = 1 | 2 | 3;

interface Package {
  id: string;
  name: string;
  duration: string;
  durationHours: number;
  price: number;
  description: string;
  shiftPattern: string | null;
}

interface Mitra {
  id: string;
  full_name: string;
  avatar_url: string | null;
  gender: string | null;
  specializations: string[];
  experience: number;
  totalOrders: number;
  is_verified: boolean;
}

interface Hospital {
  id: string;
  name: string;
}

// Penjelasan pola shift paket (snapshot shift_pattern dari server):
// berapa mitra dan bagaimana durasi dibagi per shift.
function shiftPatternLabel(pattern: string | null, durationHours: number): string {
  switch (pattern) {
    case '4':
      return 'Satu shift 4 jam, satu mitra.';
    case '8':
      return 'Satu shift 8 jam, satu mitra.';
    case '8+4':
      return 'Dua shift bergantian: 8 jam lalu 4 jam, dua mitra.';
    case '8+8+8':
      return 'Tiga shift 8 jam bergantian, tiga mitra.';
    case '8x7':
      return 'Shift 8 jam per hari selama 7 hari.';
    default:
      return durationHours > 0 ? `Total pendampingan ${durationHours} jam per pesanan.` : '';
  }
}

/**
 * Field teks mandiri (didefinisikan di module scope, bukan inline) agar tidak
 * pernah di-remount saat parent re-render — ini kunci agar keyboard tidak
 * "loncat"/tertutup saat mengetik.
 */
function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  icon,
  multiline = false,
  optional = false,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric';
  icon?: string;
  multiline?: boolean;
  optional?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label} {!optional && <Text style={styles.req}>*</Text>}
      </Text>
      <View
        style={[
          styles.fieldBox,
          multiline && styles.fieldBoxMultiline,
          focused && styles.fieldBoxFocused,
        ]}
      >
        {icon && !multiline && (
          <Ionicons name={icon as any} size={18} color={focused ? colors.primary : colors.textLight} style={{ marginRight: 10 }} />
        )}
        <TextInput
          style={[styles.fieldInput, multiline && styles.fieldInputMultiline]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.muted}
          keyboardType={keyboardType}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </View>
    </View>
  );
}

export default function BookingScreen({ userId, onSubmit }: BookingScreenProps) {
  const { width } = useWindowDimensions();
  // Layout responsif: chip gender & jadwal sejajar, avatar mitra menyesuaikan lebar.
  const isNarrow = width < 360;

  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [selectedHospital, setSelectedHospital] = useState('');
  const [conditionNotes, setConditionNotes] = useState('');

  const [step, setStep] = useState<BookingStep>(1);
  const [loading, setLoading] = useState(true);

  const [packages, setPackages] = useState<Package[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [mitras, setMitras] = useState<Mitra[]>([]);

  const [selectedPackage, setSelectedPackage] = useState<Package | null>(null);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('');
  const [showHospitalDropdown, setShowHospitalDropdown] = useState(false);

  const [roomNumber, setRoomNumber] = useState('');
  const [diagnosis, setDiagnosis] = useState('');

  const [mitraGender, setMitraGender] = useState<string>('');
  const [selectedMitraId, setSelectedMitraId] = useState<string>('');

  const [startDate, setStartDate] = useState<Date | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [consentTerms, setConsentTerms] = useState(false);
  const [consentHealthData, setConsentHealthData] = useState(false);
  const [proofUploaded, setProofUploaded] = useState(false);
  const [proofUri, setProofUri] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const [pkgRes, hospRes, mitraRes] = await Promise.all([
          supabase
            .from('service_packages')
            .select('id, name, duration_hours, customer_price, shift_pattern, description')
            .eq('is_active', true)
            .order('duration_hours'),
          supabase.from('hospitals').select('id, name').order('name'),
          supabase.rpc('get_available_mitras'),
        ]);

        if (pkgRes.data && pkgRes.data.length > 0) {
          const mapped: Package[] = pkgRes.data
            .filter((p: any) => Number(p.customer_price) > 0)
            .map((p: any) => ({
              id: p.id,
              name: p.name || `Paket ${p.duration_hours} Jam`,
              duration: `${p.duration_hours} Jam`,
              durationHours: Number(p.duration_hours) || 0,
              price: Number(p.customer_price),
              description: p.description || `Layanan pendampingan ${p.duration_hours} jam.`,
              shiftPattern: typeof p.shift_pattern === 'string' ? p.shift_pattern : null,
            }));
          setPackages(mapped);
        }

        if (hospRes.data && hospRes.data.length > 0) {
          setHospitals(hospRes.data);
          setSelectedHospitalId(hospRes.data[0].id);
          setSelectedHospital(hospRes.data[0].name);
        }

        // Direktori mitra hanya lewat RPC kolom aman. Tidak ada fallback
        // membaca tabel mitras langsung: tabel itu tertutup untuk anon
        // dan memuat data sensitif (telepon, rekening, GPS).
        const mitraRows: any[] = mitraRes.data || [];
        if (mitraRes.error) {
          console.warn('RPC get_available_mitras gagal:', mitraRes.error.message);
        }

        if (mitraRows.length > 0) {
          const mappedMitra: Mitra[] = mitraRows.map((m: any) => ({
            id: m.id,
            full_name: m.full_name || 'Mitra Pendamping',
            avatar_url: m.avatar_url || null,
            gender: m.gender || null,
            specializations:
              Array.isArray(m.specializations) && m.specializations.length ? m.specializations : ['Pendamping Pasien'],
            experience: Number(m.experience) || 0,
            totalOrders: Number(m.total_orders_completed) || 0,
            is_verified: !!m.is_verified,
          }));
          setMitras(mappedMitra);
        }
      } catch (err) {
        console.warn('Gagal memuat data booking:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value);

  const filteredMitras = useMemo(() => {
    if (!mitraGender) return mitras;
    return mitras.filter((m) => m.gender === mitraGender || !m.gender);
  }, [mitraGender, mitras]);

  const sortedPackages = useMemo(
    () => [...packages].sort((a, b) => a.durationHours - b.durationHours),
    [packages],
  );

  const handleNextStep = () => {
    if (step === 1) {
      if (!patientName.trim() || !patientAge.trim()) {
        Alert.alert('Form Belum Lengkap', 'Nama dan usia pasien wajib diisi.');
        return;
      }
      if (!selectedHospitalId) {
        Alert.alert('Form Belum Lengkap', 'Silakan pilih rumah sakit tujuan.');
        return;
      }
      if (!diagnosis.trim()) {
        Alert.alert('Form Belum Lengkap', 'Diagnosa / keluhan pasien wajib diisi.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!selectedMitraId) {
        Alert.alert('Pilih Mitra', 'Silakan pilih mitra pendamping terlebih dahulu.');
        return;
      }
      if (!selectedPackage) {
        Alert.alert('Pilih Paket', 'Silakan pilih paket layanan.');
        return;
      }
      if (!startDate || !startTime) {
        Alert.alert('Pilih Jadwal', 'Tanggal dan waktu mulai wajib diisi.');
        return;
      }
      setStep(3);
    }
  };

  const handlePrevStep = () => {
    if (step > 1) setStep((prev) => (prev - 1) as BookingStep);
  };

  const pickProof = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Izin Diperlukan', 'Beri izin akses galeri untuk mengunggah bukti transfer.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setProofUri(result.assets[0].uri);
      setProofUploaded(true);
    }
  };

  const uploadProof = async (): Promise<string | null> => {
    if (!proofUri) return null;
    const ext = (proofUri.split('.').pop()?.split('?')[0] || 'jpg').toLowerCase();
    const fileName = `${userId}-${Date.now()}.${ext}`;
    const contentType = `image/${ext === 'jpg' ? 'jpeg' : ext}`;

    // Baca file lokal jadi bytes. `fetch(file://).arrayBuffer()` kerap menggantung
    // di Android/Hermes, jadi pakai expo-file-system yang andal untuk file lokal.
    const bytes = await new File(proofUri).bytes();

    const { error: uploadError } = await supabase.storage
      .from('payment_proofs')
      .upload(fileName, bytes, { contentType, upsert: false });
    if (uploadError) {
      throw new Error(`Gagal mengunggah bukti transfer: ${uploadError.message}`);
    }
    const { data } = supabase.storage.from('payment_proofs').getPublicUrl(fileName);
    return data.publicUrl;
  };

  const pad2 = (n: number) => String(n).padStart(2, '0');

  const handleFinalSubmit = async () => {
    const missingConsent = bookingConsentMissing({ consentTerms, consentHealthData });
    if (missingConsent.length) {
      Alert.alert('Persetujuan Belum Lengkap', `Harap ${missingConsent.join(' dan ')} terlebih dahulu.`);
      return;
    }
    if (!proofUploaded) {
      Alert.alert('Bukti Belum Diunggah', 'Harap unggah bukti transfer pembayaran terlebih dahulu.');
      return;
    }
    if (!selectedPackage || !selectedMitraId || !selectedHospitalId) {
      Alert.alert('Data Tidak Lengkap', 'Pastikan paket, mitra, dan rumah sakit sudah dipilih.');
      return;
    }

    setIsSubmitting(true);
    try {
      const proofUrl = await uploadProof();

      // Order dibuat di server web: harga, snapshot komisi, dan guard mitra
      // dihitung di sana agar sama persis dengan web. Mobile tidak lagi
      // menghitung uang (dulu: mitra_earnings = total * 0.85 hardcoded).
      const toDateString = (d: Date) =>
        `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      const toTimeString = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

      const res = await createOrderViaServer({
        mitraId: selectedMitraId,
        hospitalId: selectedHospitalId,
        packageId: selectedPackage.id,
        patientName: patientName.trim(),
        patientAge: parseInt(patientAge, 10) || 0,
        roomNumber: roomNumber.trim() || undefined,
        diagnosis: diagnosis.trim(),
        specialNotes: conditionNotes.trim() || undefined,
        durationHours: selectedPackage.durationHours,
        startDate: startDate ? toDateString(startDate) : undefined,
        startTime: startTime ? toTimeString(startTime) : undefined,
        paymentProofUrl: proofUrl,
        ...bookingConsentPayload({ consentTerms, consentHealthData }),
      });
      if (!res.success) throw new Error(res.error);

      const orderNumber = (res.data as { orderNumber?: string })?.orderNumber || 'pesanan Anda';
      setIsSubmitting(false);
      Alert.alert('Pesanan Sukses!', `Pesanan ${orderNumber} terkirim. Admin akan memverifikasi bukti transfer Anda.`, [
        { text: 'Lacak Sekarang', onPress: onSubmit },
      ]);
    } catch (err: any) {
      setIsSubmitting(false);
      Alert.alert('Gagal Membuat Pesanan', err.message || 'Terjadi kesalahan sistem.');
    }
  };

  if (loading) {
    return (
      <View style={styles.loaderScreen}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loaderScreenText}>Memuat data pemesanan...</Text>
      </View>
    );
  }

  const selectedMitra = mitras.find((m) => m.id === selectedMitraId);
  const stepTitle = step === 1 ? 'Detail Informasi Pasien' : step === 2 ? 'Pilih Pendamping & Paket' : 'Pembayaran & Konfirmasi';

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <ScrollView
        style={styles.scrollRoot}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Progress Stepper */}
        <View style={styles.stepperContainer}>
          <Text style={styles.stepperText}>Langkah {step} dari 3</Text>
          <Text style={styles.stepperTitle}>{stepTitle}</Text>
          <View style={styles.stepRow} accessibilityLabel={`Langkah ${step} dari 3: ${stepTitle}`}>
            {['Pasien', 'Mitra & Paket', 'Bayar'].map((label, i) => {
              const n = (i + 1) as BookingStep;
              const state = n === step ? 'active' : n < step ? 'done' : 'todo';
              return (
                <View
                  key={label}
                  style={[
                    styles.stepSeg,
                    state === 'active' && styles.stepSegActive,
                    state === 'done' && styles.stepSegDone,
                  ]}
                >
                  <Text
                    style={[
                      styles.stepSegText,
                      state === 'active' && styles.stepSegTextActive,
                      state === 'done' && styles.stepSegTextDone,
                    ]}
                  >
                    {n}. {label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* STEP 1 */}
        {step === 1 && (
          <View style={styles.stepContainer}>
            <View style={styles.formCard}>
              <Field label="Nama Lengkap Pasien" value={patientName} onChangeText={setPatientName} placeholder="Masukkan nama lengkap pasien" icon="person-outline" />

              <View style={[styles.row, isNarrow && styles.rowStacked]}>
                <View style={styles.rowItem}>
                  <Field label="Usia Pasien" value={patientAge} onChangeText={setPatientAge} placeholder="65" keyboardType="numeric" icon="calendar-outline" />
                </View>
                <View style={styles.rowItem}>
                  <Text style={styles.fieldLabel}>Jenis Kelamin <Text style={styles.req}>*</Text></Text>
                  <View style={styles.chipRow}>
                    {(['Laki-laki', 'Perempuan'] as const).map((g) => (
                      <TouchableOpacity key={g} style={[styles.chip, patientGender === g && styles.chipActive]} onPress={() => setPatientGender(g)}>
                        <Text style={[styles.chipText, patientGender === g && styles.chipTextActive]}>{g}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Rumah Sakit Tujuan <Text style={styles.req}>*</Text></Text>
                <TouchableOpacity style={styles.dropdown} onPress={() => setShowHospitalDropdown(!showHospitalDropdown)}>
                  <Text style={styles.dropdownText}>{selectedHospital || 'Pilih rumah sakit'}</Text>
                  <Ionicons name={showHospitalDropdown ? 'chevron-up' : 'chevron-down'} size={18} color={theme.muted} />
                </TouchableOpacity>
                {showHospitalDropdown && (
                  <View style={styles.dropdownMenu}>
                    {hospitals.map((h) => (
                      <TouchableOpacity
                        key={h.id}
                        style={styles.dropdownItem}
                        onPress={() => {
                          setSelectedHospital(h.name);
                          setSelectedHospitalId(h.id);
                          setShowHospitalDropdown(false);
                        }}
                      >
                        <Text style={styles.dropdownItemText}>{h.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              <Field label="Nomor Ruangan / Kamar" value={roomNumber} onChangeText={setRoomNumber} placeholder="Melati 302 (opsional)" icon="bed-outline" optional />
              <Field label="Diagnosa / Keluhan Pasien" value={diagnosis} onChangeText={setDiagnosis} placeholder="Pasca operasi, stroke, perlu bantuan mobilitas" multiline />
              <Field label="Catatan Khusus Tambahan" value={conditionNotes} onChangeText={setConditionNotes} placeholder="Instruksi khusus untuk mitra (opsional)" multiline optional />

              <Button title="Lanjutkan" onPress={handleNextStep} iconName="arrow-forward" style={styles.fullBtn} />
            </View>
          </View>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <View style={styles.stepContainer}>
            <Text style={styles.sectionLabel}>Preferensi Gender Mitra *</Text>
            <View style={styles.chipRow}>
              {['Laki-laki', 'Perempuan'].map((g) => (
                <TouchableOpacity key={g} style={[styles.chip, mitraGender === g && styles.chipActive]} onPress={() => setMitraGender(g)}>
                  <Text style={[styles.chipText, mitraGender === g && styles.chipTextActive]}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {mitraGender !== '' && (
              <>
                <Text style={styles.sectionLabel}>Pilih Mitra Pendamping *</Text>
                {filteredMitras.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>Belum ada mitra tersedia untuk preferensi ini.</Text>
                  </View>
                ) : (
                  <View style={styles.mitraGrid}>
                    {filteredMitras.map((m) => {
                      const isSelected = selectedMitraId === m.id;
                      return (
                        <TouchableOpacity
                          key={m.id}
                          style={[styles.mitraTile, isSelected && styles.cardActive]}
                          onPress={() => setSelectedMitraId(m.id)}
                          activeOpacity={0.8}
                        >
                          {isSelected && (
                            <View style={styles.mitraCheck}>
                              <Ionicons name="checkmark" size={12} color="#FFF" />
                            </View>
                          )}
                          {m.avatar_url ? (
                            <Image source={{ uri: m.avatar_url }} style={styles.mitraTileAvatar} />
                          ) : (
                            <View
                              style={[styles.mitraTileAvatar, styles.avatarFallback]}
                            >
                              <Text style={styles.avatarText}>{m.full_name.charAt(0).toUpperCase()}</Text>
                            </View>
                          )}
                          <Text style={styles.mitraTileName} numberOfLines={2}>{m.full_name}</Text>
                          <View style={styles.mitraTileMetaRow}>
                            <Ionicons name="briefcase-outline" size={11} color={colors.textLight} />
                            <Text style={styles.mitraTileMeta}>
                              {m.experience > 0 ? `${m.experience} th pengalaman` : 'Mitra baru'}
                            </Text>
                          </View>
                          <View style={styles.mitraTileSkills}>
                            {m.specializations.slice(0, 2).map((s) => (
                              <View key={s} style={styles.skillBadge}>
                                <Text style={styles.skillBadgeText} numberOfLines={1}>{s}</Text>
                              </View>
                            ))}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </>
            )}

            <Text style={styles.sectionLabel}>Pilih Paket Layanan *</Text>
            {sortedPackages.length === 0 ? (
              <Text style={styles.packageDesc}>
                Paket layanan belum bisa dimuat. Periksa sinyal lalu buka kembali halaman ini.
              </Text>
            ) : (
              sortedPackages.map((pkg) => (
                <TouchableOpacity key={pkg.id} style={[styles.packageCard, selectedPackage?.id === pkg.id && styles.cardActive]} onPress={() => setSelectedPackage(pkg)}>
                  <View style={styles.packageHeader}>
                    <Text style={styles.packageName} numberOfLines={1}>{pkg.name} ({pkg.duration})</Text>
                    <Text style={styles.packagePrice}>{formatRupiah(pkg.price)}</Text>
                  </View>
                  <Text style={styles.packageDesc}>{shiftPatternLabel(pkg.shiftPattern, pkg.durationHours)}</Text>
                </TouchableOpacity>
              ))
            )}

            <Text style={styles.sectionLabel}>Jadwal Mulai *</Text>
            <View style={styles.row}>
              <TouchableOpacity style={[styles.scheduleBox, styles.rowItem]} onPress={() => setShowDatePicker(true)}>
                <Ionicons name="calendar-outline" size={18} color={colors.primary} />
                <Text style={styles.scheduleText} numberOfLines={1}>
                  {startDate ? startDate.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Pilih Tanggal'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.scheduleBox, styles.rowItem]} onPress={() => setShowTimePicker(true)}>
                <Ionicons name="time-outline" size={18} color={colors.primary} />
                <Text style={styles.scheduleText} numberOfLines={1}>
                  {startTime ? startTime.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : 'Pilih Jam'}
                </Text>
              </TouchableOpacity>
            </View>

            {showDatePicker && (
              <DateTimePicker
                value={startDate || new Date()}
                mode="date"
                minimumDate={new Date()}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, date) => {
                  setShowDatePicker(false);
                  if (event.type === 'set' && date) setStartDate(date);
                }}
              />
            )}
            {showTimePicker && (
              <DateTimePicker
                value={startTime || new Date()}
                mode="time"
                is24Hour
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, date) => {
                  setShowTimePicker(false);
                  if (event.type === 'set' && date) setStartTime(date);
                }}
              />
            )}

            <View style={styles.navRow}>
              <Button title="Kembali" type="outline" onPress={handlePrevStep} style={styles.navBtn} />
              <Button title="Lanjutkan" onPress={handleNextStep} style={styles.navBtn} />
            </View>
          </View>
        )}

        {/* STEP 3 */}
        {step === 3 && selectedPackage && (
          <View style={styles.stepContainer}>
            <Text style={styles.sectionLabel}>Ringkasan Pesanan</Text>
            <View style={styles.invoiceCard}>
              {[
                ['Layanan', `${selectedPackage.name} (${selectedPackage.duration})`],
                ['Mitra', selectedMitra?.full_name || '-'],
                ['Jadwal', `${startDate?.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} • ${startTime?.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`],
                ['Pasien', `${patientName} (${patientAge} th, ${patientGender})`],
                ['Rumah Sakit', selectedHospital],
              ].map(([label, val]) => (
                <View key={label} style={styles.invoiceRow}>
                  <Text style={styles.invoiceLabel}>{label}</Text>
                  <Text style={styles.invoiceValue}>{val}</Text>
                </View>
              ))}
              <View style={styles.divider} />
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total Pembayaran</Text>
                <Text style={styles.totalPrice}>{formatRupiah(selectedPackage.price)}</Text>
              </View>
            </View>

            <Text style={styles.sectionLabel}>Transfer Rekening</Text>
            {OFFICIAL_PAYMENT_ACCOUNT ? (
              <View style={styles.bankCard}>
                <Text style={styles.bankName}>{OFFICIAL_PAYMENT_ACCOUNT.bankName}</Text>
                <Text style={styles.bankAccount} selectable>
                  {OFFICIAL_PAYMENT_ACCOUNT.accountNumberDisplay}
                </Text>
                <Text style={styles.bankHolder}>a.n. {OFFICIAL_PAYMENT_ACCOUNT.accountHolder}</Text>
                <Text style={styles.bankHint}>
                  Tekan lama nomor rekening untuk menyalin. Periksa nama penerima di aplikasi bank Anda
                  harus sama persis, lalu tulis nama pasien ({patientName.trim() || 'nama pasien'}) pada
                  berita transfer agar pembayaran mudah dikenali admin.
                </Text>
              </View>
            ) : (
              <View style={styles.bankCard}>
                <Text style={styles.bankHint}>
                  Nomor rekening resmi belum tersedia di aplikasi. Jangan transfer ke nomor lain;
                  selesaikan pembayaran lewat halaman booking web Penjaga Hati.
                </Text>
              </View>
            )}

            <Text style={styles.sectionLabel}>Unggah Bukti Transfer *</Text>
            <TouchableOpacity style={[styles.uploadCard, proofUploaded && styles.cardActive]} onPress={pickProof} disabled={isSubmitting}>
              {proofUploaded ? (
                <View style={styles.uploadContent}>
                  {proofUri && <Image source={{ uri: proofUri }} style={styles.proofPreview} resizeMode="cover" />}
                  <Ionicons name="checkmark-circle" size={32} color={colors.primary} />
                  <Text style={styles.uploadTextOk}>Bukti transfer berhasil dipilih</Text>
                  <Text style={styles.uploadSub}>Ketuk untuk mengganti gambar</Text>
                </View>
              ) : (
                <View style={styles.uploadContent}>
                  <Ionicons name="cloud-upload-outline" size={32} color={colors.textLight} />
                  <Text style={styles.uploadText}>Klik di sini untuk Unggah Bukti</Text>
                  <Text style={styles.uploadSub}>Format JPG atau PNG maks 5MB</Text>
                </View>
              )}
            </TouchableOpacity>

            <Text style={styles.sectionLabel}>Persetujuan *</Text>
            {[
              { checked: consentTerms, toggle: () => setConsentTerms((v) => !v), label: 'Saya menyetujui Syarat dan Ketentuan serta Kebijakan Privasi Penjaga Hati.' },
              { checked: consentHealthData, toggle: () => setConsentHealthData((v) => !v), label: 'Saya menyetujui data kesehatan pasien diproses untuk keperluan pendampingan.' },
            ].map((item) => (
              <TouchableOpacity key={item.label} style={styles.consentRow} onPress={item.toggle} accessibilityRole="checkbox" accessibilityState={{ checked: item.checked }}>
                <Ionicons name={item.checked ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
                <Text style={styles.consentText}>{item.label}</Text>
              </TouchableOpacity>
            ))}

            <View style={styles.navRow}>
              <Button title="Kembali" type="outline" onPress={handlePrevStep} style={styles.navBtn} disabled={isSubmitting} />
              <Button title="Konfirmasi & Bayar" type="accent" onPress={handleFinalSubmit} loading={isSubmitting} style={styles.navBtn} />
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollRoot: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 16, paddingBottom: 48 },
  loaderScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: colors.background },
  loaderScreenText: { marginTop: 12, color: theme.muted, fontSize: 15 },

  stepperContainer: { marginBottom: 20 },
  stepperText: { fontSize: 13, color: theme.brandStrong, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  stepperTitle: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: theme.ink, letterSpacing: -0.5, marginTop: 4 },
  // Langkah aktif kuning aksen; selesai wadah hijau; belum: permukaan bergaris.
  stepRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  stepSeg: { flex: 1, minHeight: 44, borderRadius: theme.radiusControl, borderWidth: 1, borderColor: theme.line, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  stepSegActive: { backgroundColor: theme.accent, borderColor: theme.accent },
  stepSegDone: { backgroundColor: theme.brandSoft, borderColor: theme.brandSoft },
  stepSegText: { fontSize: 13, fontWeight: '700', color: theme.muted, textAlign: 'center' },
  stepSegTextActive: { color: theme.brandDeep, fontWeight: '800' },
  stepSegTextDone: { color: theme.brandDeep, fontWeight: '800' },

  stepContainer: { gap: 14 },
  consentRow: { flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 48, paddingVertical: 6 },
  consentText: { flex: 1, fontSize: 14, lineHeight: 21, color: colors.textDark },
  sectionLabel: { fontSize: 17, fontWeight: '800', color: theme.ink, marginTop: 6 },

  formCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 18 },

  // Field
  field: { marginBottom: 14 },
  fieldLabel: { fontSize: 14, fontWeight: '700', color: theme.ink, marginBottom: 7 },
  req: { color: colors.error },
  fieldBox: { minHeight: 52, borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, paddingHorizontal: 14, backgroundColor: theme.surface, flexDirection: 'row', alignItems: 'center' },
  fieldBoxMultiline: { minHeight: 92, alignItems: 'flex-start', paddingVertical: 10 },
  fieldBoxFocused: { borderColor: colors.primary, backgroundColor: colors.white },
  fieldInput: { flex: 1, fontSize: 16, color: theme.ink, paddingVertical: 12, minHeight: 48 },
  fieldInputMultiline: { minHeight: 72, textAlignVertical: 'top' },

  // Responsive rows
  row: { flexDirection: 'row', gap: 10 },
  rowStacked: { flexDirection: 'column' },
  rowItem: { flex: 1 },

  // Chips
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, minHeight: 52, borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface, paddingHorizontal: 8 },
  chipActive: { borderColor: theme.brand, backgroundColor: theme.brandSoft },
  chipText: { fontSize: 14, color: theme.muted, fontWeight: '700', textAlign: 'center' },
  chipTextActive: { color: theme.brandDeep, fontWeight: '800' },

  // Dropdown
  dropdown: { minHeight: 52, borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, paddingHorizontal: 14, backgroundColor: theme.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dropdownText: { fontSize: 16, color: theme.ink, flex: 1 },
  dropdownMenu: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, borderRadius: theme.radiusControl, marginTop: 6, overflow: 'hidden' },
  dropdownItem: { minHeight: 48, justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: theme.line },
  dropdownItemText: { fontSize: 15, color: theme.ink },

  // Cards shared
  cardActive: { borderColor: theme.brand, backgroundColor: theme.brandTint },

  // Mitra
  // Mitra grid (2 kolom, tanpa rating)
  mitraGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  mitraTile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: theme.radiusTile,
    padding: 14,
    borderWidth: 1.5,
    borderColor: theme.line,
    alignItems: 'center',
  },
  mitraCheck: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mitraTileAvatar: { width: 56, height: 56, borderRadius: theme.radiusTile, backgroundColor: theme.brandSoft },
  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: theme.brandSoft },
  avatarText: { color: theme.brandDeep, fontSize: 22, fontWeight: '800' },
  mitraTileName: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textDark,
    textAlign: 'center',
    marginTop: 9,
    minHeight: 34,
  },
  mitraTileMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  mitraTileMeta: { fontSize: 13, color: theme.muted, fontWeight: '600' },
  mitraTileSkills: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'center', marginTop: 8 },
  skillBadge: { backgroundColor: theme.brandSoft, borderRadius: theme.radiusPill, paddingHorizontal: 9, paddingVertical: 4, maxWidth: '100%' },
  skillBadgeText: { fontSize: 12, fontWeight: '700', color: theme.brandDeep },

  emptyBox: { padding: 20, backgroundColor: theme.surface, borderRadius: theme.radiusCard, alignItems: 'center' },
  emptyText: { fontSize: 14, lineHeight: 21, color: theme.muted, textAlign: 'center' },

  // Package
  tierLabel: { fontSize: 12, fontWeight: '900', marginBottom: 6, letterSpacing: 0.5 },
  packageCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 16, borderWidth: 1.5, borderColor: theme.line, marginBottom: 10 },
  packageHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 8 },
  packageName: { fontSize: 16, fontWeight: '800', color: theme.ink, flex: 1 },
  packagePrice: { fontSize: 20, fontWeight: '800', color: theme.brandDeep },
  packageDesc: { fontSize: 14, color: theme.muted, lineHeight: 21 },

  // Schedule
  scheduleBox: { minHeight: 52, borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, backgroundColor: theme.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8 },
  scheduleText: { fontSize: 14, fontWeight: '700', color: theme.ink, flexShrink: 1 },

  // Invoice
  invoiceCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 18 },
  invoiceRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, gap: 12 },
  invoiceLabel: { fontSize: 14, color: theme.muted },
  invoiceValue: { fontSize: 14, fontWeight: '700', color: theme.ink, textAlign: 'right', flex: 1 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontSize: 16, fontWeight: '800', color: theme.ink },
  totalPrice: { fontSize: 24, fontWeight: '800', color: theme.brandDeep },

  // Bank
  bankCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 18 },
  bankRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  bankName: { fontSize: 13, fontWeight: '800', color: theme.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  bankAccount: { fontSize: 20, fontWeight: '800', color: theme.ink, marginTop: 4, letterSpacing: 0.5 },
  bankHolder: { fontSize: 14, color: theme.ink, marginTop: 2 },
  bankHint: { fontSize: 14, lineHeight: 21, color: theme.muted, marginTop: 10 },

  // Upload
  uploadCard: { minHeight: 128, paddingVertical: 16, backgroundColor: theme.surface, borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.line, borderRadius: theme.radiusCard, alignItems: 'center', justifyContent: 'center' },
  uploadContent: { alignItems: 'center' },
  proofPreview: { width: 160, height: 160, borderRadius: 12, marginBottom: 10 },
  uploadText: { fontSize: 15, fontWeight: '800', color: theme.ink, marginTop: 8 },
  uploadTextOk: { fontSize: 15, fontWeight: '800', color: theme.brandDeep, marginTop: 8 },
  uploadSub: { fontSize: 13, color: theme.muted, marginTop: 3 },

  // Buttons
  fullBtn: { marginTop: 8, width: '100%' },
  navRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  navBtn: { flex: 1 },
});
