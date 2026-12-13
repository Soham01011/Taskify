import { useAppTheme } from '@/hooks/use-theme';
import { RADIUS, SPACING } from '@/src/constants/theme';
import { Transaction } from '@/src/types/expense';
import { Calendar, Trash2, User, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

type DeleteTab = 'merchant' | 'month' | 'range';

interface DeleteDataModalProps {
  visible: boolean;
  onClose: () => void;
  transactions: Transaction[];
  selectedMonth?: string;
  onDeleteByCounterparty: (counterparty: string) => void;
  onDeleteByMonth: (monthKey: string) => void;
  onDeleteByDateRange: (startDate: string, endDate: string) => void;
}

export const DeleteDataModal: React.FC<DeleteDataModalProps> = ({
  visible,
  onClose,
  transactions,
  selectedMonth,
  onDeleteByCounterparty,
  onDeleteByMonth,
  onDeleteByDateRange,
}) => {
  const { colors, isDark } = useAppTheme();
  const [activeTab, setActiveTab] = useState<DeleteTab>('merchant');
  const [merchantInput, setMerchantInput] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const counterparties = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of transactions) {
      const name = tx.counterparty?.trim();
      if (!name) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [transactions]);

  const months = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of transactions) {
      const monthKey = tx.date?.slice(0, 7);
      if (!monthKey) continue;
      counts.set(monthKey, (counts.get(monthKey) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([monthKey, count]) => ({ monthKey, count }))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [transactions]);

  const handleConfirmDeleteMerchant = (targetName: string) => {
    const trimmed = targetName.trim();
    if (!trimmed) return;
    const matchCount = transactions.filter(
      (t) => t.counterparty.trim().toLowerCase() === trimmed.toLowerCase()
    ).length;

    if (matchCount === 0) {
      Alert.alert('No Matches', `No transactions found for "${trimmed}".`);
      return;
    }

    Alert.alert(
      'Delete Transactions',
      `Delete all ${matchCount} transaction${matchCount === 1 ? '' : 's'} with "${trimmed}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDeleteByCounterparty(trimmed);
            setMerchantInput('');
            onClose();
          },
        },
      ]
    );
  };

  const handleConfirmDeleteMonth = (monthKey: string) => {
    const matchCount = transactions.filter((t) => t.date.startsWith(monthKey)).length;
    if (matchCount === 0) {
      Alert.alert('No Matches', `No transactions found for ${monthKey}.`);
      return;
    }

    Alert.alert(
      'Delete Month Data',
      `Delete all ${matchCount} transaction${matchCount === 1 ? '' : 's'} in ${monthKey}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDeleteByMonth(monthKey);
            onClose();
          },
        },
      ]
    );
  };

  const handleConfirmDeleteRange = () => {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(startDate.trim()) || !dateRegex.test(endDate.trim())) {
      Alert.alert('Invalid Date', 'Please enter dates in YYYY-MM-DD format.');
      return;
    }
    const start = startDate.trim();
    const end = endDate.trim();
    if (start > end) {
      Alert.alert('Invalid Range', 'Start date must be on or before end date.');
      return;
    }

    const matchCount = transactions.filter((t) => {
      const d = t.date.slice(0, 10);
      return d >= start && d <= end;
    }).length;

    if (matchCount === 0) {
      Alert.alert('No Matches', `No transactions found between ${start} and ${end}.`);
      return;
    }

    Alert.alert(
      'Delete Date Range',
      `Delete all ${matchCount} transaction${matchCount === 1 ? '' : 's'} from ${start} to ${end}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDeleteByDateRange(start, end);
            setStartDate('');
            setEndDate('');
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Trash2 size={18} color={colors.danger} />
              <Text style={[styles.title, { color: colors.text }]}>Delete Expense Data</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={[styles.tabRow, { backgroundColor: isDark ? '#1A1D21' : '#F1F5F9' }]}>
            {(
              [
                { id: 'merchant', label: 'Merchant / User' },
                { id: 'month', label: 'Month' },
                { id: 'range', label: 'Date Range' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  style={[styles.tabBtn, active && { backgroundColor: colors.card }]}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Text style={[styles.tabText, { color: active ? colors.text : colors.textSecondary }]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {activeTab === 'merchant' && (
              <View style={styles.section}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Enter or select a user / merchant to delete all their transactions:
                </Text>
                <View style={styles.inputRow}>
                  <TextInput
                    style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                    placeholder="Merchant or user name..."
                    placeholderTextColor={colors.textSecondary}
                    value={merchantInput}
                    onChangeText={setMerchantInput}
                  />
                  <TouchableOpacity
                    style={[styles.deleteBtn, { backgroundColor: colors.danger }]}
                    onPress={() => handleConfirmDeleteMerchant(merchantInput)}
                  >
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>

                {counterparties.map((item) => (
                  <TouchableOpacity
                    key={item.name}
                    style={[styles.listRow, { borderColor: colors.border }]}
                    onPress={() => handleConfirmDeleteMerchant(item.name)}
                  >
                    <View style={styles.listRowLeft}>
                      <User size={15} color={colors.textSecondary} />
                      <Text style={[styles.listRowTitle, { color: colors.text }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                    </View>
                    <Text style={[styles.listRowCount, { color: colors.danger }]}>
                      {item.count} tx
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {activeTab === 'month' && (
              <View style={styles.section}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Select a month to delete all of its transactions:
                </Text>
                {months.length === 0 ? (
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    No monthly data available.
                  </Text>
                ) : (
                  months.map((m) => (
                    <TouchableOpacity
                      key={m.monthKey}
                      style={[
                        styles.listRow,
                        { borderColor: colors.border },
                        m.monthKey === selectedMonth && { borderColor: colors.primary },
                      ]}
                      onPress={() => handleConfirmDeleteMonth(m.monthKey)}
                    >
                      <View style={styles.listRowLeft}>
                        <Calendar size={15} color={colors.textSecondary} />
                        <Text style={[styles.listRowTitle, { color: colors.text }]}>
                          {m.monthKey}
                        </Text>
                      </View>
                      <Text style={[styles.listRowCount, { color: colors.danger }]}>
                        Delete {m.count} tx
                      </Text>
                    </TouchableOpacity>
                  ))
                )}
              </View>
            )}

            {activeTab === 'range' && (
              <View style={styles.section}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Delete all transactions within an inclusive date range (YYYY-MM-DD):
                </Text>
                <TextInput
                  style={[styles.inputFull, { color: colors.text, borderColor: colors.border }]}
                  placeholder="Start Date (e.g. 2026-12-01)"
                  placeholderTextColor={colors.textSecondary}
                  value={startDate}
                  onChangeText={setStartDate}
                />
                <TextInput
                  style={[styles.inputFull, { color: colors.text, borderColor: colors.border }]}
                  placeholder="End Date (e.g. 2026-12-15)"
                  placeholderTextColor={colors.textSecondary}
                  value={endDate}
                  onChangeText={setEndDate}
                />
                <TouchableOpacity
                  style={[styles.deleteBtnFull, { backgroundColor: colors.danger }]}
                  onPress={handleConfirmDeleteRange}
                >
                  <Trash2 size={16} color="#FFFFFF" />
                  <Text style={styles.deleteBtnText}>Delete Date Range</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderTopWidth: 1,
    padding: SPACING.lg,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  tabRow: {
    flexDirection: 'row',
    borderRadius: RADIUS.md,
    padding: 4,
    marginBottom: SPACING.md,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
  },
  body: {
    maxHeight: 360,
  },
  section: {
    gap: 10,
    paddingBottom: SPACING.lg,
  },
  label: {
    fontSize: 13,
    marginBottom: 4,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  inputFull: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  deleteBtn: {
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtnFull: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  deleteBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: RADIUS.md,
  },
  listRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  listRowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  listRowCount: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 14,
  },
});
