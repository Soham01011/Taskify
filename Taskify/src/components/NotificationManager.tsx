import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { authApi } from '../api/auth';
import { groupApi } from '../api/groups';
import { taskApi } from '../api/tasks';
import { AppDispatch, RootState } from '../store';
import { updateGroupTask } from '../store/slices/groupSlice';
import { syncTasks } from '../store/slices/taskSlice';
import { registerBackgroundFetch } from '../utils/backgroundTasks';
import { CalendarService } from '../utils/calendarService';
import { NotificationService } from '../utils/notificationService';


export const NotificationManager: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const tasks = useSelector((state: RootState) => state.tasks.tasks);
    const groups = useSelector((state: RootState) => state.groups.groups);
    const { currentUserId, users } = useSelector((state: RootState) => state.auth);
    const currentUser = users.find(u => u.id === currentUserId);
    const calendarSyncEnabled = currentUser?.preferences?.calendarSyncEnabled ?? false;
    const preferences = currentUser?.preferences;
    // Use refs to avoid stale closures in notification listeners
    const tasksRef = React.useRef(tasks);
    const groupsRef = React.useRef(groups);
    const dispatchRef = React.useRef(dispatch);
    const currentUserRef = React.useRef(currentUser);
    const currentUserIdRef = React.useRef(currentUserId);

    useEffect(() => {
        tasksRef.current = tasks;
        groupsRef.current = groups;
        dispatchRef.current = dispatch;
        currentUserRef.current = currentUser;
        currentUserIdRef.current = currentUserId;
    }, [tasks, groups, dispatch, currentUser, currentUserId]);

    useEffect(() => {
        // Initialize permissions and get push token
        const setupNotifications = async () => {
            const token = await NotificationService.requestPermissions();
            if (token) {
                console.log('Registered for push notifications with token:', token);
                await AsyncStorage.setItem('pushToken', token);

                // Sync token with backend if user is logged in
                if (currentUserId) {
                    try {
                        await authApi.updatePushToken(token);
                        console.log('Push token synced with backend');
                    } catch (error) {
                        console.error('Failed to sync push token with backend:', error);
                    }
                }
            }
        };

        setupNotifications();

        // Register background fetch
        registerBackgroundFetch();

        // Handle notification selection (tapping on notification or action buttons)
        const responseSubscription = Notifications.addNotificationResponseReceivedListener(async response => {
            const data = (response.notification.request.content.data || {}) as any;
            const actionIdentifier = response.actionIdentifier;
            const taskId = data.taskId;

            if (data.type === 'FREE_TIME_IDEA' || data.type === 'FREE_TIME_TASK') {
                console.log('Opened free time suggestion:', data.type, data.itemId);
                await Notifications.dismissNotificationAsync(response.notification.request.identifier);
                return;
            }

            if (taskId) {
                console.log('Notification interaction for task:', taskId, 'Action:', actionIdentifier);

                // Handle "Mark as Completed" action
                if (actionIdentifier === 'MARK_COMPLETED') {
                    try {
                        if (data.type === 'PERSONAL_TASK') {
                            const res = await taskApi.completeInstance(taskId);
                            if (res.data?.instance) {
                                dispatchRef.current(syncTasks() as any);
                            }
                        } else if (data.type === 'GROUP_TASK') {
                            const group = groupsRef.current.find(g => g.tasks.some(t => t._id === taskId));
                            if (group) {
                                const res = await groupApi.updateTask(group._id, taskId, { completed: true });
                                // Find the updated task in the group response
                                const updatedTask = res.data.tasks.find(t => t._id === taskId);
                                if (updatedTask) {
                                    dispatchRef.current(updateGroupTask({
                                        groupId: group._id,
                                        task: updatedTask
                                    }));
                                }
                            }
                        }
                        // Dismiss the notification after action
                        await Notifications.dismissNotificationAsync(taskId);
                    } catch (error) {
                        console.error('Failed to mark task as completed from notification:', error);
                    }
                }
            }
        });

        // Handle notification received while app is in foreground
        const notificationSubscription = Notifications.addNotificationReceivedListener(async notification => {
            const data = (notification.request.content.data || {}) as any;

            // Check if this is a sync request from backend
            const needsSync = await NotificationService.handleSilentSync(data, tasksRef.current);
            if (needsSync) {
                console.log('Sync triggered by remote notification, refreshing data');
            }

            // Specific flow for GROUP_TASK_ASSIGNED
            if (data.type === 'GROUP_TASK_ASSIGNED') {
                // Update local store with the new task
                if (data.groupId) {
                    dispatchRef.current(updateGroupTask({
                        groupId: data.groupId as string,
                        task: data
                    }));
                }

                // If assigned to current user, give immediate feedback and schedule reminder
                const prefs = currentUserRef.current?.preferences;
                if (data.userId === currentUserId && prefs?.notificationsEnabled !== false && prefs?.groupNotificationsEnabled !== false) {
                    // Show immediate notification
                    await Notifications.scheduleNotificationAsync({
                        content: {
                            title: "📋 New Task Assigned",
                            body: `You've been assigned: ${data.task || data.title}`,
                            data: { ...data, type: 'ASSIGNMENT_NOTICE' },
                            sound: 'default',
                        },
                        trigger: null, // deliver immediately
                    });

                    // Schedule reminder for due date
                    await NotificationService.scheduleTaskNotification(data, true, [], prefs?.calendarSyncEnabled);
                }
            }

            console.log('Notification received:', notification.request.content.title);
        });

        return () => {
            responseSubscription.remove();
            notificationSubscription.remove();
        };
    }, [currentUserId]); // Re-run when user logs in/out to sync token correctly


    useEffect(() => {
        // Sync both personal and group tasks whenever they change or preferences change
        const sync = async () => {
            if (calendarSyncEnabled) {
                await CalendarService.syncTasksToCalendar(tasks, groups);
            }
            await NotificationService.syncTasksWithNotifications(
                tasks,
                groups,
                preferences
            );
        };
        sync();
    }, [tasks, groups, calendarSyncEnabled, preferences, dispatch]);


    useEffect(() => {
        // Persist currentUserId, accessToken, refreshToken, and calendarSyncEnabled for background task access
        if (currentUserId && currentUser?.accessToken) {
            AsyncStorage.setItem('currentUserId', currentUserId);
            AsyncStorage.setItem('accessToken', currentUser.accessToken);
            if (currentUser.refreshToken) {
                AsyncStorage.setItem('refreshToken', currentUser.refreshToken);
            }
            AsyncStorage.setItem('calendarSyncEnabled', currentUser.preferences?.calendarSyncEnabled ? 'true' : 'false');
        } else {
            AsyncStorage.removeItem('currentUserId');
            AsyncStorage.removeItem('accessToken');
            AsyncStorage.removeItem('refreshToken');
            AsyncStorage.removeItem('calendarSyncEnabled');
        }
    }, [currentUserId, currentUser?.accessToken, currentUser?.refreshToken, currentUser?.preferences?.calendarSyncEnabled]);

    return null;
};
