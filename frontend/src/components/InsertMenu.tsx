/**
 * Insert menu component - dropdown for template selection
 */

import { useState } from 'react';
import {
  Button,
  Menu,
  MenuItem,
  ListItemText,
  Typography,
} from '@mui/material';
import {
  Add as AddIcon,
  KeyboardArrowDown as ArrowDownIcon,
} from '@mui/icons-material';
import type { TemplateCategory, Template } from '../templates/types';

interface InsertMenuProps {
  category: TemplateCategory;
  onSelect: (template: Template) => void;
  disabled?: boolean;
}

export function InsertMenu({ category, onSelect, disabled }: InsertMenuProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleSelect = (template: Template) => {
    handleClose();
    onSelect(template);
  };

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        startIcon={<AddIcon />}
        endIcon={<ArrowDownIcon />}
        onClick={handleClick}
        disabled={disabled}
        sx={{ textTransform: 'none' }}
      >
        {category.label}
      </Button>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'left',
        }}
      >
        {category.templates.map((template) => (
          <MenuItem
            key={template.id}
            onClick={() => handleSelect(template)}
            sx={{ minWidth: 250 }}
          >
            <ListItemText
              primary={template.label}
              secondary={
                <Typography variant="caption" color="text.secondary">
                  {template.description}
                </Typography>
              }
            />
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
