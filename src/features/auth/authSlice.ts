import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiClient } from '@/services/apiClient';
import type { AsyncStatus, UserProfile } from '@/shared/types/domain';

export interface AuthState {
  user: UserProfile | null;
  status: AsyncStatus;
  error: string | null;
}

const initialState: AuthState = {
  user: {
    id: 'usr-1',
    name: 'Dom Cobb',
    email: 'cobb@dublin-forecast.dev',
    role: 'ML Researcher',
    organization: 'Urban Mobility Lab',
    emptyThresholdBikes: 2,
  },
  status: 'succeeded',
  error: null,
};

export const loginUser = createAsyncThunk<UserProfile, string, { rejectValue: string }>(
  'auth/loginUser',
  async (email, { rejectWithValue }) => {
    try {
      return await apiClient.auth.login(email);
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Login failed');
    }
  }
);

export const updateUserProfile = createAsyncThunk<UserProfile, UserProfile, { rejectValue: string }>(
  'auth/updateUserProfile',
  async (profile, { rejectWithValue }) => {
    try {
      return await apiClient.auth.updateProfile(profile);
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Profile update failed');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      state.user = null;
      state.status = 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.user = action.payload;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Login error';
      })
      .addCase(updateUserProfile.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(updateUserProfile.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.user = action.payload;
      })
      .addCase(updateUserProfile.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Profile update error';
      });
  },
});

export const { logout } = authSlice.actions;
export const authReducer = authSlice.reducer;
