import { useCallback, useReducer, useRef } from 'react';
import { Alert } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { groupApi } from '../api/groups';
import { taskApi } from '../api/tasks';
import { AppDispatch, RootState } from '../store';
import { fetchGroups } from '../store/slices/groupSlice';
import { addTasks, addV2Task, syncTasks } from '../store/slices/taskSlice';
import { linkTaskExpense } from '../store/slices/expenseSlice';
import { CalendarService } from '../utils/calendarService';

export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'monthly' | 'six-months' | 'annually' | 'schedule';

export interface SubtaskItem {
    id: string;
    title: string;
}

export interface TaskFormState {
    title: string;
    description: string;
    dueDate: Date | null;
    alarmType: 'push' | 'alarm';
    alarmReminderTime: Date | null;
    subtasks: SubtaskItem[];
    newSubtaskTitle: string;
    showSubtaskInput: boolean;
    isDatePickerVisible: boolean;
    isReminderPickerVisible: boolean;
    isTimePickerVisible: boolean;
    isStartDatePickerVisible: boolean;
    isEndDatePickerVisible: boolean;
    loading: boolean;
    error: string;
    selectedGroupId: string | null;
    assignee: { id: string; username: string } | null;
    showGroupPicker: boolean;
    showAssigneePicker: boolean;
    showRecurrencePicker: boolean;
    frequency: RecurrenceFrequency;
    daysOfWeek: number[];
    dayOfMonth: number | null;
    lastWeekend: boolean;
    timeOfDay: Date | null;
    startDate: Date | null;
    endDate: Date | null;
    // Time slot stored as separate hours/minutes to match API format: timeSlots: [{ hours, minutes }]
    timeSlotHours: number;
    timeSlotMinutes: number;
    showTimeSlotPicker: boolean;
    showExpensePicker: boolean;
    expenseCategory: string | null;
    expenseSubCategory: string | null;
    expenseAmount: string;
}

type FormAction =
    | { type: 'SET_FIELD'; field: keyof TaskFormState; value: any }
    | { type: 'ADD_SUBTASK' }
    | { type: 'REMOVE_SUBTASK'; id: string }
    | { type: 'TOGGLE_ALARM_TYPE' }
    | { type: 'SUBMIT_START' }
    | { type: 'SUBMIT_SUCCESS' }
    | { type: 'SUBMIT_ERROR'; error: string };

const initialState: TaskFormState = {
    title: '',
    description: '',
    dueDate: new Date(),
    alarmType: 'push',
    alarmReminderTime: null,
    subtasks: [],
    newSubtaskTitle: '',
    showSubtaskInput: false,
    isDatePickerVisible: false,
    isReminderPickerVisible: false,
    isTimePickerVisible: false,
    isStartDatePickerVisible: false,
    isEndDatePickerVisible: false,
    loading: false,
    error: '',
    selectedGroupId: null,
    assignee: null,
    showGroupPicker: false,
    showAssigneePicker: false,
    showRecurrencePicker: false,
    frequency: 'none',
    daysOfWeek: [],
    dayOfMonth: null,
    lastWeekend: false,
    timeOfDay: null,
    startDate: null,
    endDate: null,
    timeSlotHours: 0,
    timeSlotMinutes: 30,
    showTimeSlotPicker: false,
    showExpensePicker: false,
    expenseCategory: null,
    expenseSubCategory: null,
    expenseAmount: '',
};

function formReducer(state: TaskFormState, action: FormAction): TaskFormState {
    switch (action.type) {
        case 'SET_FIELD': return { ...state, [action.field]: action.value };
        case 'ADD_SUBTASK': {
            const trimmedTitle = state.newSubtaskTitle.trim();
            if (trimmedTitle) {
                return {
                    ...state,
                    subtasks: [...state.subtasks, { id: Date.now().toString(), title: trimmedTitle }],
                    newSubtaskTitle: '',
                    showSubtaskInput: false
                };
            }
            return { ...state, newSubtaskTitle: '', showSubtaskInput: false };
        }
        case 'REMOVE_SUBTASK':
            return { ...state, subtasks: state.subtasks.filter(s => s.id !== action.id) };
        case 'TOGGLE_ALARM_TYPE':
            return { ...state, alarmType: state.alarmType === 'push' ? 'alarm' : 'push' };
        case 'SUBMIT_START':
            return { ...state, loading: true, error: '' };
        case 'SUBMIT_SUCCESS':
            return { ...initialState, loading: false };
        case 'SUBMIT_ERROR':
            return { ...state, loading: false, error: action.error };
        default: return state;
    }
}

export function useCreateTask(onSuccess: () => void) {
    const dispatch = useDispatch<AppDispatch>();
    const [state, localDispatch] = useReducer(formReducer, initialState);
    const { currentUserId, users } = useSelector((state: RootState) => state.auth);
    const currentUser = users.find(u => u.id === currentUserId);
    const { groups } = useSelector((state: RootState) => state.groups);
    const isSubmittingRef = useRef(false);

    const toggleAlarmType = useCallback(async () => {
        if (state.alarmType === 'push') {
            const hasPermission = await CalendarService.checkPermission();
            if (!hasPermission) {
                const granted = await CalendarService.requestPermissions();
                if (!granted) {
                    Alert.alert(
                        'Calendar Permission Required',
                        'Creating native alarms requires calendar permission to add alerts to your local calendar app.'
                    );
                    return;
                }
            }
            localDispatch({ type: 'SET_FIELD', field: 'alarmType', value: 'alarm' });
        } else {
            localDispatch({ type: 'SET_FIELD', field: 'alarmType', value: 'push' });
        }
    }, [state.alarmType]);

    const handleCreate = useCallback(async () => {
        // Immediate synchronous entry guard against rapid double-clicks
        if (isSubmittingRef.current || state.loading) {
            return;
        }

        if (!state.title.trim()) {
            localDispatch({ type: 'SET_FIELD', field: 'error', value: 'Task title is required' });
            return;
        }

        // Lock submission immediately
        isSubmittingRef.current = true;
        localDispatch({ type: 'SUBMIT_START' });

        if (state.frequency === 'schedule') {
            if (!state.startDate || !state.endDate) {
                localDispatch({ type: 'SET_FIELD', field: 'error', value: 'startDate and endDate are required for schedule recurrence' });
                isSubmittingRef.current = false;
                return;
            }

            const startMid = new Date(state.startDate.getFullYear(), state.startDate.getMonth(), state.startDate.getDate()).getTime();
            const endMid = new Date(state.endDate.getFullYear(), state.endDate.getMonth(), state.endDate.getDate()).getTime();
            const todayMid = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();

            if (endMid < startMid) {
                localDispatch({ type: 'SET_FIELD', field: 'error', value: 'endDate cannot be before startDate' });
                isSubmittingRef.current = false;
                return;
            }

            if (startMid < todayMid) {
                localDispatch({ type: 'SET_FIELD', field: 'error', value: 'startDate cannot be in the past' });
                isSubmittingRef.current = false;
                return;
            }
        }

        const isSchedule = state.frequency === 'schedule';
        const hasRecurrence = state.frequency !== 'none';

        let effectiveDueDate: string;
        let recurrenceData: any = undefined;

        if (isSchedule) {
            // Schedule recurrence: Multi-day event spanning startDate to endDate
            const effectiveStartDate = state.startDate
                ? new Date(state.startDate)
                : (state.dueDate ? new Date(state.dueDate) : new Date());

            const effectiveEndDate = state.endDate
                ? new Date(state.endDate)
                : new Date(effectiveStartDate);

            if (state.timeOfDay) {
                effectiveStartDate.setHours(state.timeOfDay.getHours(), state.timeOfDay.getMinutes(), 0, 0);
                effectiveEndDate.setHours(state.timeOfDay.getHours(), state.timeOfDay.getMinutes(), 0, 0);
            }

            const utcStartDate = effectiveStartDate.toISOString();
            const utcEndDate = effectiveEndDate.toISOString();
            const utcTimeStr = `${String(effectiveStartDate.getUTCHours()).padStart(2, '0')}:${String(effectiveStartDate.getUTCMinutes()).padStart(2, '0')}`;

            effectiveDueDate = utcStartDate;
            recurrenceData = {
                frequency: 'schedule',
                startDate: utcStartDate,
                endDate: utcEndDate,
                time: utcTimeStr,
                timeOfDay: utcTimeStr,
            };
        } else {
            // Regular task or standard recurring task: Always use state.dueDate
            const effectiveDate = state.dueDate ? new Date(state.dueDate) : new Date();

            if (hasRecurrence && state.timeOfDay) {
                effectiveDate.setHours(state.timeOfDay.getHours(), state.timeOfDay.getMinutes(), 0, 0);
            }

            effectiveDueDate = effectiveDate.toISOString();

            if (hasRecurrence) {
                const utcTimeStr = `${String(effectiveDate.getUTCHours()).padStart(2, '0')}:${String(effectiveDate.getUTCMinutes()).padStart(2, '0')}`;
                recurrenceData = {
                    frequency: state.frequency,
                    daysOfWeek: state.daysOfWeek,
                    dayOfMonth: state.dayOfMonth ?? undefined,
                    lastWeekend: state.lastWeekend,
                    timeOfDay: utcTimeStr,
                };
            }
        }

        // Build timeSlots payload: [{ hours, minutes }]
        const timeSlotsPayload = [{ hours: state.timeSlotHours, minutes: state.timeSlotMinutes }];

        try {
            if (state.selectedGroupId) {
                const activeGroup = groups.find(g => g._id === state.selectedGroupId);
                await groupApi.assignTask(state.selectedGroupId, {
                    userId: state.assignee?.id || '',
                    username: state.assignee?.username || '',
                    task: state.title.trim(),
                    duedate: effectiveDueDate,
                    timeSlots: timeSlotsPayload,
                    subtasks: state.subtasks.map(s => ({ title: s.title, completed: false })),
                    recurrence: recurrenceData
                });
                if (currentUserId) {
                    dispatch(fetchGroups({ userId: currentUserId }));
                }

                // If alarm or calendar sync is enabled, sync to local calendar
                if (state.alarmType === 'alarm' || currentUser?.preferences?.calendarSyncEnabled) {
                    await CalendarService.createOrUpdateTaskEvent({
                        title: state.title.trim(),
                        description: state.description.trim(),
                        dueDate: effectiveDueDate,
                        timeSlots: timeSlotsPayload,
                        alarm_type: state.alarmType,
                        alarm_reminder_time: state.alarmReminderTime?.toISOString() || effectiveDueDate,
                        groupName: activeGroup?.name,
                    });
                }
            } else {
                const response = await taskApi.createV2({
                    title: state.title.trim(),
                    description: state.description.trim(),
                    dueDate: effectiveDueDate,
                    timeSlots: timeSlotsPayload,
                    subtasks: state.subtasks.map(s => ({ title: s.title, completed: false })),
                    alarm_type: state.alarmType,
                    alarm_reminder_time: state.alarmReminderTime?.toISOString() || effectiveDueDate,
                    recurrence: recurrenceData,
                });
                if (response?.data) {
                    const data = response.data as any;
                    if (data.template && Array.isArray(data.instances)) {
                        dispatch(addV2Task(data));
                    } else {
                        dispatch(addTasks(data));
                    }

                    if (state.expenseCategory) {
                        const parsedAmount = state.expenseAmount ? parseFloat(state.expenseAmount) : undefined;
                        const link = {
                            category: state.expenseCategory,
                            subCategory: state.expenseSubCategory || 'General',
                            amount: parsedAmount && !isNaN(parsedAmount) ? parsedAmount : undefined,
                        };
                        if (data.template?._id) {
                            dispatch(linkTaskExpense({ taskId: data.template._id, link }));
                        }
                        if (Array.isArray(data.instances)) {
                            data.instances.forEach((inst: any) => {
                                if (inst?._id) dispatch(linkTaskExpense({ taskId: inst._id, link }));
                            });
                        } else if (Array.isArray(data)) {
                            data.forEach((t: any) => {
                                if (t?._id) dispatch(linkTaskExpense({ taskId: t._id, link }));
                            });
                        } else if (data._id) {
                            dispatch(linkTaskExpense({ taskId: data._id, link }));
                        }
                    }
                }
                dispatch(syncTasks());

                // If alarm or calendar sync is enabled, sync each created task to local calendar
                if (state.alarmType === 'alarm' || currentUser?.preferences?.calendarSyncEnabled) {
                    const createdTask = response?.data;
                    if (Array.isArray(createdTask)) {
                        await Promise.all(
                            createdTask.map((taskItem) =>
                                CalendarService.createOrUpdateTaskEvent(taskItem)
                            )
                        );
                    } else {
                        const taskPayload = createdTask || {
                            title: state.title.trim(),
                            description: state.description.trim(),
                            dueDate: effectiveDueDate,
                            timeSlots: timeSlotsPayload,
                            alarm_type: state.alarmType,
                            alarm_reminder_time: state.alarmReminderTime?.toISOString() || effectiveDueDate,
                        };
                        await CalendarService.createOrUpdateTaskEvent(taskPayload);
                    }
                }
            }
            localDispatch({ type: 'SUBMIT_SUCCESS' });
            onSuccess();
        } catch (err: any) {
            const errorMsg = err?.response?.data?.error || err?.response?.data?.message || 'Failed to create task';
            localDispatch({ type: 'SUBMIT_ERROR', error: errorMsg });
        } finally {
            isSubmittingRef.current = false;
        }
    }, [state, dispatch, currentUserId, currentUser, groups, onSuccess]);

    return {
        state,
        setField: (field: keyof TaskFormState, value: any) => localDispatch({ type: 'SET_FIELD', field, value }),
        addSubtask: () => localDispatch({ type: 'ADD_SUBTASK' }),
        removeSubtask: (id: string) => localDispatch({ type: 'REMOVE_SUBTASK', id }),
        toggleAlarmType,
        handleCreate
    };
}
